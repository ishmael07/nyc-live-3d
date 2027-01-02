// The car you sit in, and the last ones that were badly hit: drawn one by one instead of with the traffic, so that they can have clear glass, a real inside, a nose that lifts over a kerb, dents, scratches and broken lamps.
// Real models (cars/fleet.js) come with everything their driver sees; doors, steering wheel and dents are the work of their program. The computed bodies are for kinds without a model and as long as one is on its way.
import * as THREE from 'three';
import { BODIES, TYPES, carMaterial } from '../../cars.js';
import { kitMaterial } from '../../kit.js';
import { present, drawn, Row } from '../../cars/fleet.js';
import { carPaint, numbers } from '../../cars/paint.js';
import { layout, cabin, helm, dials, needle, fittings, name as call } from './cabin.js';
import { sits, place } from './seat.js'; import { glide } from './hands.js';
import { panes, husking, plan, kindOf, lookOf, cabinet, cabinetry, steering, sleeve, pointer, pane, wristOf, cabinMaterial, screenMaterial } from './cockpit.js';
import { createScreens, DIALS, GLASS as PANE } from './screens.js';
const { min, max, abs, hypot, cos, sin, PI } = Math, clamp = (x, a, b) => max(a, min(b, x)), fract = (x) => x - Math.floor(x);
/** Can the paint of the cars be opened for this? The words that are replaced have to be in the shader; when somebody changes them, the car keeps its dark glass and that is all. */
const SP = [0, 0, 0], GLASS = 'if(g>0.){', SEAT = 'cabin(p,V)', PAINT = 'diffuseColor.rgb=paintCar(vColor.rgb);';
const DAMAGE = /* glsl */ `
uniform vec4 uHurt, uLamp4; uniform float uHurtS; float gSee=0.;
/** One door can be open: uDoor = its edges, its side, 1: leave it out, -1: draw nothing else. uPil: the slope of the windshield, the height of the windows and of the roof. The car is one piece; the door is cut out of it here. */
uniform vec4 uDoor, uPil; uniform float uSill; bool atDoor(vec3 p){ float s=p.y*uDoor.z, W=uC[0].z, u=clamp((p.z-uPil.z)/(uPil.w-uPil.z),0.,1.); return s>.3*W&&p.z>uSill&&p.x>uDoor.x&&p.x<uDoor.y&&(p.z<uPil.z||p.x<mix(uPil.x,uPil.y,u)-.05)&&(p.z<uPil.w-.11||s>.64*W); }
float hn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 a=i.xy+i.z*37., b=a+37.; return mix(mix(mix(hs(a),hs(a+vec2(1.,0.)),f.x),mix(hs(a+vec2(0.,1.)),hs(a+vec2(1.,1.)),f.x),f.y),mix(mix(hs(b),hs(b+vec2(1.,0.)),f.x),mix(hs(b+vec2(0.,1.)),hs(b+vec2(1.,1.)),f.x),f.y),f.z); }
/** Scratches, bare metal and crumpled sheet where it was hit; a lamp that is out is a dark hole. uHurt: front, left, back, right 0..1. uLamp4: front left, front right, back left, back right: 1 broken. */
vec3 hurt(vec3 c){ vec3 p=vCp; float W=uC[0].z, xf=uC[0].x, xb=uC[0].y; vec4 z=vec4(smoothstep(xf-.95,xf-.05,p.x),smoothstep(W-.22,W-.03,p.y),smoothstep(xb+.85,xb+.05,p.x),smoothstep(W-.22,W-.03,-p.y))*uHurt; float low=1.-.75*smoothstep(.75,1.15,p.z), k=max(max(z.x,z.z),max(z.y,z.w))*low; if(k<=.01||vKit.z<.5&&vCu.y>4.5) return c;
  float a=hn(p*vec3(3.1,3.1,5.)+uHurtS), b=hn(p*vec3(5.,24.,46.)+uHurtS*3.), d=hn(p*vec3(7.,7.,9.)+uHurtS*7.); float rub=smoothstep(.98-.62*k,1.06-.55*k,a*.55+b*.5), bare=smoothstep(.55,.75,rub*b*1.3), dirt=smoothstep(.9-.5*k,1.2-.4*k,d);
  c=mix(c,mix(vec3(.10,.10,.105),c*.45,.4),rub*.85); c=mix(c,vec3(.36,.37,.38),bare); gM=mix(gM,.75,bare); gR=mix(gR,mix(.6,.42,bare),rub); gCoat*=1.-rub; c*=1.-.35*dirt; gN+=(vec3(hn(p*6.5+uHurtS),hn(p*6.5+uHurtS+9.),hn(p*6.5+uHurtS+21.))-.5)*1.5*k*k;
  vec4 q=vec4(step(xf-.75,p.x)*vec2(step(.25,p.y),step(.25,-p.y)),step(p.x,xb+.6)*vec2(step(.3,p.y),step(.3,-p.y))); float out1=min(1.,dot(q,uLamp4)); gE*=1.-out1; return c; }
`;
/** glass: draw only the panes; otherwise everything but them, and the back of the sheet as dark lining. */
function open(mat, U, glass, first) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.userData.hill = 'tilt'; /*hill:tilt*/ mat.onBeforeCompile = (s, r) => {
    prev.call(mat, s, r); Object.assign(s.uniforms, U); let f = s.fragmentShader; if (!f.includes(GLASS) || !f.includes(PAINT) || !f.includes('vec3 paintCar(')) { if (first) console.warn('driving: the paint of the cars has changed, the glass stays dark'); if (glass) s.fragmentShader = f.replace(/\}\s*$/, 'discard;}'); return; }
    f = f.replace('vec3 paintCar(', `${DAMAGE}\nvec3 paintCar(`).replace(GLASS, `gSee=g; ${GLASS}`); if (glass) f = f.split(SEAT).join('vec3(0.)');
    const cut = '\n if(uDoor.w!=0.&&((uDoor.w>0.)==atDoor(vCp)||uDoor.w<0.&&vCp.z<uPil.z-.03&&abs(vCp.y)<.85*uC[0].z)) discard;'; // a door is a sheet, not the whole side of the car
    f = f.replace(PAINT, glass ? `${PAINT}${cut}\n if(gSee<.5) discard; diffuseColor=vec4(vec3(.002,.003,.003),mix(.16,.62,step(vCp.x,uC[2].y-.05)*(1.-vFlag.x)*uTint)); gN=vec3(0.);` : `${PAINT}${cut}\n if(gSee>.5) discard; if(!gl_FrontFacing){ diffuseColor.rgb=vec3(.045,.045,.047); gR=.85; gM=0.; gCoat=0.; gE=vec3(0.); gN=vec3(0.); } else diffuseColor.rgb=hurt(diffuseColor.rgb);`);
    if (glass) f = f.replace('uniform vec4 uHurt', 'uniform float uTint; uniform vec4 uHurt').replace(/gE\+=g\*\(/, 'gE+=g*('); s.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => `hero|${glass ? 1 : 0}|${key.call(mat)}`; return mat;
}
/** Bends the sheet where it was hit: hits = [{ u, v: metres in the frame of the car, k: 0..1, nx, ny: the way it was pushed }]. Points near it go in, with folds, and never further than the wheels allow. */
export function bend(P0, P, hits, S, seed = 0) {
  P.set(P0); const W = S.W; for (const h of hits) { const R = 0.55 + 0.75 * h.k, deep = 0.05 + 0.3 * h.k; for (let i = 0; i < P0.length; i += 3) { const x = P0[i], y = P0[i + 1], z = P0[i + 2], dx = x - h.u, dy = y - h.v, d2 = (dx * dx + dy * dy) / (R * R); if (d2 > 1 || z > 1.32) continue; const fold = 0.62 + 0.38 * sin(x * 9.1 + z * 13.7 + seed) * cos(y * 10.3 - z * 7.9 + seed * 2), f = (1 - d2) * (1 - d2) * (z < 0.95 ? 1 : max(0, (1.32 - z) / 0.37)) * deep * fold; P[i] += h.nx * f; P[i + 1] += h.ny * f; P[i + 2] += (abs(h.nx) > 0.6 && z > 0.6 ? 0.22 : -0.05) * f; } }
  return P;
}
/** The hits a program can show: the hardest ones. */
export const worst = (hits, n = 8) => (hits.length <= n ? hits : [...hits].sort((a, b) => b.k - a.k).slice(0, n));
export function createHeroes({ group, low, max: most = low ? 1 : 3, shown = null /* (mesh) → can the card draw it already? */ }) {
  const bodies = new Map(), insides = new Map(), wheels = new Map(), list = [], trim = kitMaterial({ side: THREE.DoubleSide }), M = new THREE.Matrix4(), Q = new THREE.Matrix4(), A = new THREE.Matrix4(), S1 = new THREE.Matrix4(), H2 = new THREE.Matrix4(), V = new THREE.Vector3(), W1 = new THREE.Vector3(1, 1, 1), qq = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'ZYX');
  const body = (b) => { let g = bodies.get(b); if (!g) bodies.set(b, (g = BODIES[b].geo(!low))); return g; }, kept = (map, k, f) => { let g = map.get(k); if (!g) map.set(k, (g = f())); return g; };
  let glass = null, inner = null; const NONE = {}, api0 = { info: () => NONE };
  const one = (H, g, id, n = 1, mat = trim) => { const o = new THREE.InstancedMesh(g, mat, n); o.userData.ids = n > 1 ? [`${id}a${H.car.no}`, `${id}b${H.car.no}`] : [`${id}${H.car.no}`]; /* by name, or the smear of fast things takes it for a piece of the street */ o.frustumCulled = false; o.receiveShadow = true; H.own.add(o); return o; };
  /** The pieces of a cabin, one with each call, while somebody stands at the door; true when all are there. */
  function prepare(R, c, n, L, whole = false) {
    if (R.none) return true; const E = R.E; if (!E) { const e = (R.E = panes(R.lod, L.seat, L.W)); R.none = !e.W.length || !e.S[1].length; return false; } const K = lookOf(n, c.no), key = `${n}|${K.n}`; if (!R.C) R.C = plan(L, E, K.kind); if (!R.husk) { const W = R.peel ||= husking(R.lod, E, L, R.C.floor), t = performance.now(); do { const r = W.next(); if (r.done) { R.husk = r.value; R.peel = null; } } while (!R.husk && (whole || performance.now() - t < 2)); return false; }
    if (!insides.has(`cab|${key}`)) { const t = performance.now(); if (R.made?.key !== key) R.made = { key, W: cabinetry(L, E, R.C, K) }; for (;;) { const r = R.made.W.next(); if (r.done) { insides.set(`cab|${key}`, r.value); R.made = null; break; } if (!whole && performance.now() - t > 2) break; } return false; } if (!wheels.has(`grip|${key}`)) { kept(wheels, `grip|${key}`, () => steering(R.C, K)); return false; } return true;
  }
  /** What its driver sees: made for him when he sits down, kept for the next car of the same model and colours. Null while the model is not complete. */
  function sitIn(H) {
const c = H.car, R = H.room; while (!prepare(R, c, H.real, H.L, true)); if (R.none) return (H.cock = { none: true }); glass ||= createScreens({ low }); inner ||= { body: cabinMaterial(), dials: screenMaterial(glass.dials), panel: screenMaterial(glass.panel) };
    const { E, C, husk: shut } = R, name = H.real, K = lookOf(name, c.no), key = `${name}|${K.n}`, D = C.dial, Q = C.screen, fine = K.kind === 'fine', gl = PANE[K.kind], off = new THREE.Matrix4().makeRotationY(fine ? D.tilt * 0.6 : D.tilt).setPosition(D.x - (fine ? 0.031 : 0.0005), D.y, D.z + (fine ? 0.006 : 0)), X = (H.cock = { C, K, off, shut, in: false, dark: K.kind === 'sport' || K.roof < 0x600000 ? 0.94 : 0.55, kind: K.kind, ratio: Q.w / Q.h, turn: 0, spin: 0, list: [] }), add = (g, id, n, mat) => { const o = one(H, g, id, n, mat); o.userData.n = n; o.count = 0; X.list.push(o); return o; };
    X.body = add(kept(insides, `cab|${key}`, () => cabinet(H.L, E, C, K)), 'cab', 1, inner.body); X.wheel = add(kept(wheels, `grip|${key}`, () => steering(C, K)), 'grip', 1, inner.body); X.arms = add(kept(wheels, 'arms', () => sleeve(C)), 'arm', 2, inner.body); X.pins = add(kept(wheels, `hand|${K.kind === 'sport'}`, () => pointer(K.kind)), 'hand', DIALS[K.kind].length, inner.body);
    X.dials = add(kept(wheels, `dial|${key}`, () => { const g = pane(0, 0, 0, gl[0], gl[1], 0); g.applyMatrix4(off); return g; }), 'dial', 1, inner.dials); X.panel = add(kept(wheels, `panel|${key}`, () => pane(Q.x, Q.y, Q.z, Q.w, Q.h, Q.tilt, Q.yaw)), 'panel', 1, inner.panel); if (H.L.T.taxi || H.L.T.police) { const g = kept(insides, `fit|${key}|${c.t}`, () => fittings(c, { x: C.xd - 0.11, z: C.top + 0.006 })); if (g) X.fit = add(g, 'fit', 1); }
  }
  /** S1: where the body is. */
  function cockpit(H, dt, wink) {
    const { car: c, cock: X } = H, { C } = X, W = C.wheel, b = c.b; for (const o of [X.body, X.dials, X.panel, X.fit]) if (o) { o.setMatrixAt(0, S1); o.instanceMatrix.needsUpdate = true; } const t = 1.7 * Math.tanh(((c.steer || 0) * 4.6) / 1.7); glide(X, 'turn', 'spin', t, 0.15, dt);
    Q.makeRotationX(-X.turn); H2.makeRotationY(W.tilt).multiply(Q).setPosition(W.x, W.y, W.z); A.copy(H2); H2.premultiply(S1); X.wheel.setMatrixAt(0, H2); X.wheel.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, w = wristOf(C, s, WR); V.set(w[0], w[1], w[2]).applyMatrix4(A); const ex = C.eye[0] + 0.06, ey = W.y + s * 0.285, ez = C.eye[2] - 0.5; D0.set(ex - V.x, ey - V.y, ez - V.z); const l = D0.length(); D0.multiplyScalar(1 / l); D1.set(-D0.y, D0.x, 0).normalize(); D2.crossVectors(D0, D1); Q.makeBasis(D0.multiplyScalar(l), D1, D2).setPosition(V.x, V.y, V.z).premultiply(S1); X.arms.setMatrixAt(i, Q); } X.arms.instanceMatrix.needsUpdate = true;
    const on = b && b.health > 0 && b.on, L = DIALS[X.kind], r = H.turn ||= [-0.75 * PI, -0.75 * PI]; for (let i = 0; i < L.length; i++) { const q = L[i], to = q[3] ? min(1, abs(c.v) / 53.6) : on ? min(1, max(0.1, b.rpm || 0)) : 0; r[i] += ((to - 0.5) * 1.5 * PI - r[i]) * min(1, dt * 11); const k = q[2] / 0.0412; Q.makeRotationX(r[i]).scale(V.set(1, k, k)).setPosition(-0.0015, q[0], q[1]).premultiply(X.off).premultiply(S1); X.pins.setMatrixAt(i, Q); } X.pins.instanceMatrix.needsUpdate = true;
    glass.update(dt, X.kind, c, wink, api0.info, X.ratio);
  }
  const WR = [0, 0, 0], D0 = new THREE.Vector3(), D1 = new THREE.Vector3(), D2 = new THREE.Vector3();
  /** A real one. */
  function dress(H) { const R = H.room, ids = [`hero${H.car.no}`]; for (const r of H.rows) r.dispose(); H.more = R.more; H.rows = [new Row(1, R.lod, [[H.mats[0], R.more ? 'shell' : 'solid', { ids }], [H.mats[1], 'glass', { still: true }]])]; H.rows[0].meshes[1].renderOrder = 5; if (R.more) H.rows.push(new Row(1, R.more, [[H.mats[0], null, { ids }]])); for (const r of H.rows) H.own.add(...r.meshes); }
  function real(c, n) {
    const F = present(), R = F.inside(n), U = Object.assign(numbers(R.I, null, low), { uCarPic: R.pic }), H = { car: c, t: c.t, real: n, room: R, L: layout(c), U, mats: ['near', 'glass'].map((w) => carPaint(w, U, { low, doors: true })), doors: [0, 0, 0, 0].map(() => ({ k: 0, to: 0 })), rows: [], more: null, seat: null, hits: [], own: new THREE.Group(), hurtAt: -1, seen: 0 }; U.uHurtS.value = (c.no % 97) * 0.37; dress(H); group.add(H.own); return H;
  }
  /** The simple car of the traffic stays in the street until the card has really drawn this one: else there is none at all while its programs are being built, and the driver sits in the air. */
  function there(H) { if (!shown) return true; let ok = true, n = 0; const ask = (o) => { if (o.material && o.visible) { n++; if (!shown(o)) ok = false; } }; if (H.real) H.rows[0].meshes.forEach(ask); else H.own.traverseVisible(ask); return ok && n > 0; }
  function follow(H, wink, dt, at) { // where it is, what turns, what is broken
    const { car: c, U } = H, b = c.b, L = H.L; if (H.more !== H.room.more) dress(H); E.set(b?.tilt || 0, b?.nose || 0, c.h); qq.setFromEuler(E); M.compose(V.set(c.x, c.y, c.z || 0), qq, W1); for (const r of H.rows) { r.put(c, 1, wink); M.toArray(r.matrix.array); r.at[0] = r.at[1] = 0; r.flush(); }
    U.uTurn.value = clamp((c.steer || 0) * 4.6, -4, 4); U.uCrew.value = H.keep || c.sat === false ? 0 : 1; U.uBack.value.set(c.rev ? 1 : 0, c.beam && c.on ? 1 : 0, H.cock?.in ? H.cock.dark : 0); const D = U.uDoor.value; for (let i = 0; i < 4; i++) { const d = H.doors[i]; if (d.k !== d.to) d.k += clamp(d.to - d.k, -dt * 3.4, dt * 4.2); D.setComponent(i, (i & 1 ? 1 : -1) * d.k * d.k * (3 - 2 * d.k) * 1.12); }
    const sit = !!H.keep && !!at.first && !!at.seat && !!H.more; if (H.keep && H.more && !H.cock && (sit || prepare(H.room, c, H.real, H.L))) sitIn(H); const X = H.cock && !H.cock.none ? H.cock : null; if (X) { for (const o of X.list) { o.visible = !!H.keep; o.count = sit ? o.userData.n : 0; /* none of it from outside, but its programs are built */ } if (X.in !== sit) { const g = H.rows[0].meshes[0].geometry, q = X.shut; X.in = sit; const w = H.rows[0].meshes[1].geometry; if (sit) { g.setIndex(q.index); w.setIndex(q.index); } g.setDrawRange(q.start, sit ? q.out : q.all); if (q.glass) w.setDrawRange(q.glass[0], sit ? q.glass[2] : q.glass[1]); } if (sit) { H.rows[1].meshes[0].visible = false; if (H.seat) H.seat.visible = false; if (H.pins) H.pins.visible = false; const r = L.r, dip = c.dip, lean = c.lean; A.set(1, 0, dip, -r * dip, 0, 1, -lean, r * lean, -dip, lean, 1, 0, 0, 0, 0, 1); S1.multiplyMatrices(M, A); cockpit(H, dt, wink); } }
    if (H.seat && !(X && sit)) { H.seat.visible = true; const r = L.r, dip = c.dip, lean = c.lean; A.set(1, 0, dip, -r * dip, 0, 1, -lean, r * lean, -dip, lean, 1, 0, 0, 0, 0, 1); S1.multiplyMatrices(M, A); H.seat.setMatrixAt(0, S1); H.seat.instanceMatrix.needsUpdate = true; if (H.pins) needles(H, at, dt); }
    const n = (c.hits?.length || 0) + (c.scars || 0); if (n !== H.hurtAt) { H.hurtAt = n; U.uHurt.value.fromArray((b?.dents || [0, 0, 0, 0]).map((v) => min(1, v))); U.uLamp4.value.fromArray(c.lost || [0, 0, 0, 0]); const h = worst(c.hits || []); U.uHits.value = h.length; h.forEach((q, i) => { U.uHit.value[i].set(q.u, q.v, q.k, c.no); U.uPush.value[i].set(q.nx, q.ny, 0, 0); }); }
  }
  function build(c, inside) {
    const n = drawn(c); call(c.t, n); if (n) { const H = real(c, n); if (inside) furnish(H); return H; } const T = TYPES[c.t], g0 = body(T.body), g = new THREE.BufferGeometry(); for (const k in g0.attributes) if (k !== 'position') g.setAttribute(k, g0.attributes[k]); g.setIndex(g0.index); g.setAttribute('position', new THREE.BufferAttribute(g0.attributes.position.array.slice(), 3)); g.boundingSphere = g0.boundingSphere || (g0.computeBoundingSphere(), g0.boundingSphere); g0.computeBoundingBox(); g.boundingBox = g0.boundingBox;
    const at = (n) => new THREE.InstancedBufferAttribute(new Float32Array(n), n).setUsage(THREE.DynamicDrawUsage), drive = at(4), pose = at(4); g.setAttribute('drive', drive); g.setAttribute('pose', pose);
    const U = { uHurt: { value: new THREE.Vector4() }, uLamp4: { value: new THREE.Vector4() }, uHurtS: { value: (c.no % 97) * 0.37 }, uTint: { value: T.taxi || T.police ? 0 : 1 }, uDoor: { value: new THREE.Vector4(0, 0, 1, 0) }, uPil: { value: new THREE.Vector4() }, uSill: { value: 0 } }, mats = (U) => { const a = open(carMaterial(T.body, { fine: !low, low }), U, false, true), b = open(carMaterial(T.body, { fine: !low, low }), U, true); a.side = THREE.DoubleSide; Object.assign(b, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.FrontSide }); return [a, b]; }, [m1, m2] = mats(U);
    const make = (m) => { const o = new THREE.InstancedMesh(g, m, 1); o.frustumCulled = false; o.setColorAt(0, c.col); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.receiveShadow = true; return o; }, shell = make(m1), glass = make(m2); shell.castShadow = true; shell.userData.ids = [`hero${c.no}`]; glass.instanceMatrix = shell.instanceMatrix; glass.instanceColor = shell.instanceColor; glass.renderOrder = 5;
    const L = layout(c); U.uPil.value.set(L.S.cab[0], L.S.cab[2], L.belt, L.high); U.uSill.value = L.sill; const H = { car: c, t: c.t, L, U, mats, make, door: null, leaf: null, g, g0, shell, glass, drive, pose, seat: null, helm: null, hits: [], own: new THREE.Group(), hurtAt: -1, seen: 0 }; H.own.add(shell, glass); if (inside) furnish(H); group.add(H.own); return H;
  }
  function furnish(H) { if (H.seat) return; const c = H.car, no = c.no % 60; if (H.real) { const g = kept(insides, `${H.real}|${c.t}`, () => fittings(c)); if (g) H.seat = one(H, g, 'seat'); if (H.L.dial) pins(H); return; } H.seat = one(H, kept(insides, `${c.t}|${no % 15}`, () => cabin(c, no)), 'seat'); H.helm = one(H, kept(wheels, c.t, () => helm(c)), 'helm'); pins(H); }
  function pins(H) { H.pins = one(H, kept(wheels, 'needle', needle), 'pin', 2); H.pins.receiveShadow = false; H.turn = [-0.75 * PI, -0.75 * PI]; }
  /** Revolutions and speed; S1 is where the body is. */
  function needles(H, at, dt) { const c = H.car, b = c.b; if (!(H.pins.visible = !!H.keep && at.first)) return; const n = dials(H.L), on = b && b.health > 0 && b.on ? 1 : 0, to = [on * min(1, max(0.1, b?.rpm || 0)), min(1, abs(c.v) / 53.6)]; for (let i = 0; i < 2; i++) { H.turn[i] += ((to[i] - 0.5) * 1.5 * PI - H.turn[i]) * min(1, dt * 11); Q.makeRotationX(H.turn[i]).setPosition(0, n.y[i] - H.L.y, 0).premultiply(H2.makeRotationY(n.a).setPosition(n.x, H.L.y, n.z)).premultiply(S1); H.pins.setMatrixAt(i, Q); } H.pins.instanceMatrix.needsUpdate = true; }
  function drop(H) { const i = list.indexOf(H); if (i >= 0) list.splice(i, 1); H.own.removeFromParent(); H.car.own = false; H.car.hero = null; H.seat?.dispose(); H.pins?.dispose(); for (const o of H.cock?.list || []) o.dispose(); if (H.real) { for (const r of H.rows) { r.dispose(); for (const o of r.meshes) o.dispose(); } for (const m of H.mats) m.dispose(); return; } H.g.deleteAttribute('drive'); H.g.deleteAttribute('pose'); H.g.dispose(); for (const o of [H.shell, H.glass, ...(H.leaf || [])]) { o.material.dispose(); o.dispose(); } H.helm?.dispose(); }
  /** The open doors of the real cars, for the past of the picture (gfx/motion.js, moves): they turn in the program of the paint, which nobody sees from outside, and every picture began again with a sieve of dots where a door swung. */
  const leaves = { late: true, L: [], get n() { const L = leaves.L; L.length = 0; for (const H of list) if (H.real && H.own.visible) H.doors.forEach((d, i) => { const o = H.room.I.doors?.[i + 1]; if (o && (d.k > 0 || d.to > 0)) { d.box ||= new THREE.Box3(new THREE.Vector3(...o[1]), new THREE.Vector3(...o[2])); d.at = o[0]; d.H = H; d.s = i & 1 ? 1 : -1; L.push(d); } }); return L.length; }, id: (i) => leaves.L[i], box: (i) => leaves.L[i].box,
    matrix(i, out) { const d = leaves.L[i], dip = d.H.car.dip || 0, lean = d.H.car.lean || 0, r = d.H.L.r; d.H.rows[0].meshes[0].getMatrixAt(0, out); return out.multiply(D4.set(1, 0, dip, -r * dip, 0, 1, -lean, r * lean, -dip, lean, 1, 0, 0, 0, 0, 1)).multiply(D5.makeRotationZ(swing(d)).setPosition(d.at[0], d.at[1], 0)).multiply(D5.makeTranslation(-d.at[0], -d.at[1], 0)); } }, D4 = new THREE.Matrix4(), D5 = new THREE.Matrix4(), swing = (d) => d.s * d.k * d.k * (3 - 2 * d.k) * 1.12;
  const api = {
    leaves, list, trim, /** () => what the screen in the middle shows; see screens.js. */ get info() { return api0.info; }, set info(f) { api0.info = f; },
    /** This car is drawn here from now on. keep: it is the one the player sits in. */
    show(c, { keep = false } = {}) { let H = c.hero; if (!H) { while (list.length >= most) { const old = list.filter((q) => !q.keep).sort((a, b) => a.seen - b.seen)[0]; if (!old) { if (!keep) return null; for (const q of list) q.keep = false; continue; } drop(old); } H = build(c, keep || !low); H.seen = performance.now(); list.push(H); c.own = !shown; c.hero = H; H.hits.push(...(c.hits || [])); H.hurtAt = -1; } if (keep) { for (const q of list) q.keep = false; H.keep = true; furnish(H); } H.seen = performance.now(); return H; },
    /** The player stands at the door: makes what the car needs, one part per call, so that getting in costs nothing. */
    warm(c) { const n = drawn(c); if (!c.hero) call(c.t, n); if (n) { const R = present().inside(n); return !!R.done && (!R.more || prepare(R, c, n, layout(c))); } const T = TYPES[c.t], no = c.no % 60, k = `${c.t}|${no % 15}`; if (c.hero) return true; if (!bodies.has(T.body)) body(T.body); else if (!wheels.has(c.t)) kept(wheels, c.t, () => helm(c)); else if (!insides.has(k)) kept(insides, k, () => cabin(c, no)); else return true; return false; },
    drop(c) { if (c.hero) drop(c.hero); },
    /** Opens (1) or shuts (0) a door. row 0 front, 1 back; side 1 left. It swings by itself. */
    door(c, row, side, to) { const H = c.hero; if (!H) return; if (H.real) { H.doors[(H.L.back ? row * 2 : 0) + (side > 0 ? 0 : 1)].to = to; return; } const d = H.L.doors[min(H.L.doors.length - 1, row * 2 + (side > 0 ? 0 : 1))]; if (!H.door || H.door.d !== d) H.door = { d, k: 0, to }; H.door.to = to; },
    shut(c) { const H = c.hero; if (H?.real) for (const d of H.doors) d.to = 0; else if (H?.door) H.door.to = 0; },
    /** Where the feet of somebody are who sits in there: row 0 front, 1 back; side 1 left. */
    seatOf(c, row, side) { const s = sits(c, row, side), p = place(c, s[0], s[1], SP); SP[2] = (c.z || 0) + s[2] - 0.42; return p; },
    /** The eye of its driver in the frame of the car. */
    eyeOf(c) { const X = c.hero?.cock; return X && !X.none ? X.C.eye : layout(c).eye; },
    /** wink: the blinker is lit at this moment. at: the player, to forget what is far away. */
    update(at, wink, dt = 0.016) {
      for (let i = list.length - 1; i >= 0; i--) {
        const H = list[i], c = H.car, b = c.b, d = hypot(c.x - at.x, c.y - at.y); H.own.visible = !c.off && d < 220; if (c.gone || (!H.keep && d > 230)) { drop(H); continue; } if (!H.own.visible) continue; if (!c.own && there(H)) c.own = true; if (!H.real && !H.door && drawn(c)) { const { keep } = H; drop(H); H.keep = false; api.show(c, { keep }); continue; } /* its model has come */ if (H.real) { follow(H, wink, dt, at); continue; }
        // ---- where it stands, with the slope under its wheels
        E.set(b?.tilt || 0, b?.nose || 0, c.h); qq.setFromEuler(E); M.compose(V.set(c.x, c.y, c.z || 0), qq, W1); H.shell.setMatrixAt(0, M); H.shell.instanceMatrix.needsUpdate = true;
        const D = H.drive.array, P = H.pose.array, pk = c.look + (c.sig && wink ? 2048 * (c.sig === 2 ? 3 : c.sig > 0 ? 1 : 2) : 0); D[0] = c.roll; D[1] = c.brake; D[2] = c.on; D[3] = (c.hire || 0) + 2 * c.no; P[0] = c.steer; P[1] = c.dip; P[2] = c.lean; P[3] = pk; H.drive.needsUpdate = H.pose.needsUpdate = true;
        if (H.seat) { const r = H.L.r, dip = c.dip, lean = c.lean; A.set(1, 0, dip, -r * dip, 0, 1, -lean, r * lean, -dip, lean, 1, 0, 0, 0, 0, 1); S1.multiplyMatrices(M, A); const w = H.L.wheel; Q.makeRotationFromEuler(E.set(-clamp(c.steer * 4.6, -4, 4), 0, 0)); H2.makeRotationY(w.tilt).multiply(Q); H2.premultiply(Q.makeTranslation(w.x, w.y, w.z)).premultiply(S1); H.seat.setMatrixAt(0, S1); H.helm.setMatrixAt(0, H2); H.seat.instanceMatrix.needsUpdate = H.helm.instanceMatrix.needsUpdate = true;
          needles(H, at, dt); }
        // ---- the open door: the same car once more, of which only the door is drawn, turned about its hinge
        const q = H.door; if (q) {
          q.k += clamp(q.to - q.k, -dt * 3.4, dt * 4.2); const shut = q.k < 0.004 && !q.to; if (!H.leaf) { const U2 = { ...H.U, uDoor: { value: new THREE.Vector4() } }, m = H.mats(U2); H.leaf = m.map((o) => H.make(o)); H.leaf[1].renderOrder = 5; H.leaf[0].castShadow = true; H.leaf[0].userData.ids = [`leaf${c.no}`]; H.own.add(...H.leaf); H.doorU = U2.uDoor.value; }
          const [x0, x1, s] = q.d, W = H.L.W, a = q.k * q.k * (3 - 2 * q.k) * 1.12; H.U.uDoor.value.set(x0, x1, s, shut ? 0 : 1); H.doorU.set(x0, x1, s, -1); for (const o of H.leaf) o.visible = !shut; if (shut) H.door = null; else { Q.makeRotationZ(-s * a).setPosition(x1, s * (W - 0.03), 0).multiply(A.makeTranslation(-x1, -s * (W - 0.03), 0)).premultiply(M); for (const o of H.leaf) { o.setMatrixAt(0, Q); o.instanceMatrix.needsUpdate = true; } }
        }
        // ---- the marks of what happened to it
        const n = (c.hits?.length || 0) + (c.scars || 0); if (n !== H.hurtAt) { H.hurtAt = n; const h = c.b?.dents || [0, 0, 0, 0]; H.U.uHurt.value.set(min(1, h[0]), min(1, h[1]), min(1, h[2]), min(1, h[3])); const l = c.lost || [0, 0, 0, 0]; H.U.uLamp4.value.set(l[0], l[1], l[2], l[3]); if (c.hits?.length) { const p = H.g.attributes.position; bend(H.g0.attributes.position.array, p.array, c.hits, H.L.S, c.no); p.needsUpdate = true; } }
      }
    },
    clear() { while (list.length) drop(list[0]); },
  };
  return api;
}
