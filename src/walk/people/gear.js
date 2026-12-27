// What people hold in their hands or have in front of them: umbrellas in the rain, a cup of coffee, a shopping bag, a phone, the guitar of a busker with its open case, the little flag of a tour guide.
// Each kind is one group of instances that is only drawn while somebody has such a thing. walkers.js and scenes.js say on `stage` who is out in the street, company.js draws. Things hang on the hand as it is in this very
// frame: createPoses() in moves.js knows it from the rows somebody is drawn with, so whoever draws people gives them their rows first and lets this file draw afterwards.
import * as THREE from 'three';
import { Kit, kitMaterial } from '../kit.js';
import * as R from './rig.js';
import { umbrella, cup, shop, guide, HAS_PHONE } from './moves.js';
import { holds } from './capture.js'; import { firstOf } from '../gfx/quiet.js';

/** Where the closed right hand of the computed poses is, for somebody whose rows are not known. Worked out once for each body ('m', 'f'). */
const HELD = { umbrella, cup, shop, guide }, AT = { m: {}, f: {} };
export function heldAt(kind, build = 'm') { const T = AT[build] || AT.m; if (T[kind]) return T[kind]; R.use(build); const P = R.still(0, R.pose()); HELD[kind](P, 0); const up = R.solve(P, new Float32Array(R.ROW), 0, true, build), a = R.palm(-1); a[2] += up; return (T[kind] = a); }
const bodyOf = (p) => p.build || (p.female ? 'f' : 'm');
/** Who is in the street in this frame. fresh: set by those who move them; underground nobody sets it and nothing is drawn. */
export const stage = { walkers: null, still: null, fresh: false };
/** An umbrella, x forward, the fist at the origin. uv.x: 1 the cloth, 0 shaft and handle; About 100 triangles. */
export function brolly() {
  const k = new Kit(), S = [[0.035, 0.85], [0.21, 0.825], [0.38, 0.755], [0.5, 0.65]], at = ([r, z], a) => [Math.cos(a) * r, Math.sin(a) * r, z];
  k.set(0xffffff, 0.42); for (let i = 0; i < 8; i++) { // every panel is flat and hangs in a little at its edge, which is what makes the seams stand out
    const a = (i / 8) * Math.PI * 2, b = a + Math.PI / 4, m = a + Math.PI / 8, face = (...P) => k.quad(P[0], P[1], P[2], P[3] || P[2], [1, 1, 1, 1]);
    face(at([0, 0.856], a), at(S[1], a), at(S[1], b)); face(at(S[1], a), at(S[2], a), at(S[2], b), at(S[1], b)); const e = at([0.452, 0.682], m); face(at(S[2], a), at(S[3], a), e); face(at(S[2], a), e, at(S[2], b)); face(at(S[2], b), e, at(S[3], b));
  }
  const cloth = k.u.length; k.set(0x8d9298, 0.35, 0.7); k.tube([[0, 0, 0.02], [0, 0, 0.91]], 0.006, 4); k.set(0x9a8f86, 0.5); k.tube([[0, 0, 0.09], [0, 0, -0.10], [0.02, 0, -0.135], [0.05, 0, -0.13], [0.062, 0, -0.10]], 0.0125, 5); for (let i = cloth; i < k.u.length; i += 2) k.u[i] = 0; return k.done();
}
/** A guitar on its strap in front of somebody who stands at the origin, and the open case on the ground with what people have thrown in. */
export function guitarAndCase() {
  const k = new Kit(), c = Math.cos(0.42), s = Math.sin(0.42), O = [0.165, -0.13, 1.0], P = (u, v, w) => [O[0] + w, O[1] + u * c - v * s, O[2] + u * s + v * c]; // u along the neck, v up across the strings, w away from the belly
  const L = []; for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, x = Math.cos(a), r = 0.185 - 0.03 * x - 0.038 * Math.exp(-((x - 0.18) ** 2) * 14); L.push([x * 0.245, Math.sin(a) * r]); }
  k.set(0xb9763a, 0.28); for (let i = 0; i < 20; i++) { const [a, b] = L[i], [d, e] = L[(i + 1) % 20]; k.quad(P(0, 0, 0.05), P(a, b, 0.05), P(d, e, 0.05), P(d, e, 0.05)); k.set(0x4a2412, 0.3); k.quad(P(a, b, -0.05), P(d, e, -0.05), P(d, e, 0.05), P(a, b, 0.05)); k.set(0xb9763a, 0.28); }
  k.set(0x120b07, 0.8); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, b = ((i + 1) / 10) * Math.PI * 2; k.quad(P(0.07, 0, 0.0515), P(0.07 + Math.cos(a) * 0.046, Math.sin(a) * 0.046, 0.0515), P(0.07 + Math.cos(b) * 0.046, Math.sin(b) * 0.046, 0.0515), P(0.07 + Math.cos(b) * 0.046, Math.sin(b) * 0.046, 0.0515)); }
  const bar = (u0, u1, v0, v1, w0, w1) => { k.quad(P(u0, v0, w1), P(u1, v0, w1), P(u1, v1, w1), P(u0, v1, w1)); k.quad(P(u0, v1, w1), P(u1, v1, w1), P(u1, v1, w0), P(u0, v1, w0)); k.quad(P(u0, v0, w0), P(u1, v0, w0), P(u1, v0, w1), P(u0, v0, w1)); }; bar(-0.13, -0.10, -0.075, 0.075, 0.05, 0.058); k.set(0x2a1a10, 0.4); bar(0.12, 0.68, -0.026, 0.026, 0.03, 0.062); k.set(0x3a2414, 0.4); bar(0.68, 0.83, -0.038, 0.038, 0.025, 0.05); k.set(0xd8d8d8, 0.3, 0.6); bar(-0.11, 0.68, -0.012, 0.012, 0.062, 0.0635);
  k.set(0x15110f, 0.8); k.tube([P(-0.24, 0.0, 0), [0.0, -0.24, 1.18], [-0.12, -0.06, 1.42], [0.02, 0.12, 1.5], [0.12, 0.2, 1.32], P(0.3, 0.03, 0.03)], 0.014, 4); // the strap
  k.set(0x17181b, 0.75); k.at(1.15, 0, 0, 0.18); k.box(-0.2, -0.55, 0, 0.2, 0.55, 0.11, 'bt'); k.set(0x6c1420, 0.95); k.quad([-0.19, -0.54, 0.035], [0.19, -0.54, 0.035], [0.19, 0.54, 0.035], [-0.19, 0.54, 0.035]); k.quad([-0.2, -0.55, 0.11], [-0.2, 0.55, 0.11], [-0.33, 0.55, 0.42], [-0.33, -0.55, 0.42]); k.set(0x17181b, 0.75); k.quad([-0.205, 0.55, 0.11], [-0.205, -0.55, 0.11], [-0.335, -0.55, 0.42], [-0.335, 0.55, 0.42]);
  for (let i = 0; i < 9; i++) { const x = -0.12 + ((i * 0.37) % 0.26), y = -0.42 + ((i * 0.61) % 0.84), a = i * 1.7, u = Math.cos(a), v = Math.sin(a), z = 0.04 + i * 0.002; k.set(i % 3 ? 0x7d8f72 : 0xb8b6a8, 0.9); k.quad([x - u * 0.075 + v * 0.03, y - v * 0.075 - u * 0.03, z], [x + u * 0.075 + v * 0.03, y + v * 0.075 - u * 0.03, z], [x + u * 0.075 - v * 0.03, y + v * 0.075 + u * 0.03, z + 0.01], [x - u * 0.075 - v * 0.03, y - v * 0.075 + u * 0.03, z + 0.01]); } k.at(); return k.done();
}
/** A paper cup with a lid and a brown sleeve, its middle at the origin; and a paper bag with two handles, the fist at the origin. */
function paperCup(k) { k.set(0xf1efe9, 0.75); k.turn([[0.001, -0.06], [0.029, -0.06], [0.04, 0.05]], 10); k.set(0xffffff, 0.9); k.turn([[0.0335, -0.028], [0.0385, 0.022]], 10); k.set(0xe9e9e9, 0.45); k.turn([[0.0425, 0.047], [0.0425, 0.056], [0.037, 0.062], [0.036, 0.068], [0.001, 0.066]], 10); }
function shopper(k) { const x = 0.145, y = 0.055, t = -0.13, b = -0.45; k.set(0xffffff, 0.8); k.box(-x, -y, b, x, y, t, 't'); k.set(0x9a958c, 0.9); k.quad([-x, -y, t - 0.03], [x, -y, t - 0.03], [x, y, t - 0.03], [-x, y, t - 0.03]); k.set(0xffffff, 0.8); for (const s of [1, -1]) k.quad([-x * 0.6, s * y, t - 0.03], [x * 0.6, s * y, t - 0.03], [x * 0.4, s * (y + 0.004), t + 0.035], [-x * 0.4, s * (y - 0.01), t + 0.035]); /* tissue paper */ k.set(0x2b2622, 0.7); for (const s of [1, -1]) k.tube([[-x * 0.5, s * y, t], [-x * 0.18, s * 0.012, 0.0], [x * 0.18, s * 0.012, 0.0], [x * 0.5, s * y, t]], 0.004, 3); }
/** The guide's flag on a thin stick, the fist at the origin. */
function flag(k) { k.set(0x9aa0a6, 0.4, 0.4); k.tube([[0, 0, -0.1], [0, 0, 0.62]], 0.006, 4); k.set(0xffffff, 0.8); k.quad([0.004, 0, 0.34], [-0.17, 0.02, 0.36], [-0.34, -0.015, 0.42], [0.004, 0, 0.61]); k.quad([0.004, 0, 0.61], [-0.34, -0.015, 0.42], [-0.17, 0.02, 0.36], [0.004, 0, 0.34]); }
const leash = (k) => { k.set(0x14100e, 0.8); k.tube([[0, 0, -0.5], [0, 0, 0.5]], 0.0045, 4); };
/** A phone, its middle at the origin: z the long way, x across, the screen looks along y. At night it shines. */
function phone(k) {
  const X = 0.0355, Z = 0.0735, Y = 0.0042, c = 0.0085, L = [[-X, -Z + c], [-X + c * 0.3, -Z + c * 0.3], [-X + c, -Z], [X - c, -Z], [X - c * 0.3, -Z + c * 0.3], [X, -Z + c], [X, Z - c], [X - c * 0.3, Z - c * 0.3], [X - c, Z], [-X + c, Z], [-X + c * 0.3, Z - c * 0.3], [-X, Z - c]], n = L.length;
  k.set(0x1b1c20, 0.35, 0.5); for (let i = 0; i < n; i++) { const [a, b] = L[i], [d, e] = L[(i + 1) % n]; k.quad([a, -Y, b], [d, -Y, e], [d, Y, e], [a, Y, b]); if (i && i < n - 1) { k.set(0x24262b, 0.25, 0.1); k.quad([L[0][0], -Y, L[0][1]], [d, -Y, e], [a, -Y, b], [a, -Y, b]); k.set(0x050506, 0.12, 0); k.quad([L[0][0], Y, L[0][1]], [a, Y, b], [d, Y, e], [d, Y, e]); k.set(0x1b1c20, 0.35, 0.5); } }
  const x = X - 0.0035, z = Z - 0.0045, y = Y + 0.0002, bar = (x0, z0, x1, z1, col, d = 0) => { k.set(col, 0.2, 0, 0.75); k.quad([x0, y + d, z0], [x0, y + d, z1], [x1, y + d, z1], [x1, y + d, z0]); }; bar(-x, -z, x, z, 0xdfe6ee); bar(-x, z - 0.017, x, z, 0x3f6fb5, 1e-4); for (const [i, r, w] of [[0, 0, 0.034], [1, 1, 0.026], [2, 0, 0.041], [3, 0, 0.022], [4, 1, 0.038]]) { const t = z - 0.024 - i * 0.0185; bar(r ? x - 0.004 - w : -x + 0.004, t - 0.012, r ? x - 0.004 : -x + 0.004 + w, t, r ? 0x4b8df0 : 0xffffff, 1e-4); }
  k.set(0x101114, 0.2, 0.3); k.quad([-X + 0.005, -Y - 0.0012, Z - 0.005], [-X + 0.03, -Y - 0.0012, Z - 0.005], [-X + 0.03, -Y - 0.0012, Z - 0.03], [-X + 0.005, -Y - 0.0012, Z - 0.03]); // the lenses on its back
}
/** All small things in one geometry, so that they cost one draw call together: uv.x says which triangles belong to which, every instance shows one kind. */
export const CUPS = 1, BAGS = 2, FLAG = 3, LEASH = 4, PHONE = 5;
export function trinkets() { const k = new Kit(); [paperCup, shopper, flag, leash, phone].forEach((f, i) => { const a = k.u.length; f(k); for (let j = a; j < k.u.length; j += 2) k.u[j] = i + 1; }); return k.done(); }

// Black, now and then something else; the last one is clear plastic
export const CLOTH = [[0.60, 0x101114], [0.70, 0x1a2338], [0.75, 0x3c3f45], [0.79, 0x5e1a22], [0.82, 0x1f3a2c], [0.85, 0x8b7a5e], [0.875, 0x9b2a2a], [0.9, 0x2f5f8f], [1.01, 0xdfe8ee]].map(([a, c]) => [a, new THREE.Color(c)]);
const SLEEVE = [0xf1efe9, 0xb08a62, 0xf1efe9, 0x2c4a6e, 0xf1efe9, 0x8a2b2b].map((v) => new THREE.Color(v)), PAPER = [0xf4f1ea, 0xb98d5c, 0x18181b, 0xb98d5c, 0xa31f2b, 0x9ec4c9, 0xf4f1ea, 0xd8a8a0].map((v) => new THREE.Color(v));
export const clothOf = (r) => { let i = 0; while (r > CLOTH[i][0]) i++; return i; };
const extra = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 held; varying float vHeld;').replace('#include <begin_vertex>', `#include <begin_vertex>
    if(uv.x>.5){ float r=length(transformed.xy); transformed.xy*=mix(.09,1.,held.x); transformed.z-=(1.-held.x)*(r*1.1-.06); } vHeld=uv.x*held.y;`); // a folded one hangs along its shaft
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHeld;').replace('void main() {', 'void main() { if(vHeld>.5&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>.34) discard;'); }; // clear plastic: two dots of three are missing
const WHITE = new THREE.Color(0xffffff), only = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float sort;').replace('#include <begin_vertex>', '#include <begin_vertex>\nif(abs(uv.x-sort)>.5) transformed=vec3(0.);'); };

const lit = (s) => { only(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vThin;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvThin=abs(sort-${FLAG}.)<.5&&kit.y<.1?.34:abs(sort-${BAGS}.)<.5?.12:0.;`); // cloth of the flag, paper of the bags
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vThin;').replace('#include <lights_fragment_maps>', 'if(vThin>.01) reflectedLight.directDiffuse+=through(vWpos,inverseTransformDirection(geometryNormal,viewMatrix),material.diffuseContribution*vThin);\n#include <lights_fragment_maps>'); };

/** hands: whoever knows where people's hands are, createPoses() in moves.js; one(p, far): draws what one person holds, for people who are not on the stage. */
export function createGear({ low }) {
  const group = new THREE.Group(), MAX = low ? 26 : 96, M = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'ZYX'), S = new THREE.Vector3(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), C = new THREE.Color(); let n = 0, g = 0, m = 0;
  const many = (geo, mat, max, cast) => { const o = new THREE.InstancedMesh(geo, mat, max); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.setColorAt(0, C.set(0xffffff)); o.frustumCulled = false; o.castShadow = cast; o.receiveShadow = true; o.count = 0; o.visible = false; group.add(o); return o; };
  const bg = brolly(), held = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2).setUsage(THREE.DynamicDrawUsage); bg.setAttribute('held', held); const tops = many(bg, kitMaterial({ extra, side: THREE.DoubleSide, thru: low ? 0 : 0.3 /* the sky and the sun come through the cloth: from below a coloured one glows */ }), MAX, false); tops.userData.reactive = true; let guitars = null;
  const MANY = low ? 14 : 48, tg = trinkets(), kinds = new THREE.InstancedBufferAttribute(new Float32Array(MANY), 1).setUsage(THREE.DynamicDrawUsage); tg.setAttribute('sort', kinds); const small = many(tg, kitMaterial({ extra: low ? only : lit, side: THREE.DoubleSide }), MANY, false); small.userData.reactive = true;
  /** One small thing where the matrix says; colour null: as it is. */
  const thing = (kind, X, colour) => { if (m >= MANY) return; small.setMatrixAt(m, X); small.setColorAt(m, colour || WHITE); kinds.setX(m++, kind); };
  const where = (p, x, y, z, rx, ry) => { const c = Math.cos(p.heading), s = Math.sin(p.heading), h = p.h || 1; M.compose(V.set(p.x + (x * c - y * s) * h, p.y + (x * s + y * c) * h, p.z + z * h), Q.setFromEuler(E.set(rx, ry, p.heading)), S.set(h, h, h)); return M; };
  /** The hand of p (1 left, -1 right) as it is drawn in this frame, into H; kind: where to look if nobody knows his rows. */
  const H = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 1, fx: 1, fy: 0, fz: 0 }, X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), O = new THREE.Vector3(), T = new THREE.Matrix4();
  const hand = (p, side, kind) => { if (me.hands && p.ra >= 0) return me.hands.hand(p, side, H); const A = heldAt(kind, bodyOf(p)); H.x = A[0]; H.y = A[1]; H.z = A[2]; H.tx = H.ty = H.fy = H.fz = 0; H.tz = H.fx = 1; return H; };
  /** A thing at O with the axes X, Y, Z, all seen from the body of p, in the city. */
  const put = (p, tall = 1) => { const h = p.h || 1; T.makeRotationZ(p.heading).scale(S.set(h, h, h)).setPosition(p.x, p.y, p.z); M.makeBasis(X, Y, Z).setPosition(O); if (tall !== 1) M.scale(S.set(1, 1, tall)); return M.premultiply(T); };
  /** Z the way a stick in the hand points, pulled upright by `up`; X as far as possible forward. */
  const stick = (up) => { Z.set(H.tx * (1 - up), H.ty * (1 - up), H.tz * (1 - up) + up).normalize(); X.set(1, 0, 0).addScaledVector(Z, -Z.x); if (X.lengthSq() < 0.05) X.set(0, 0, -1).addScaledVector(Z, Z.z); X.normalize(); Y.crossVectors(Z, X); O.set(H.x, H.y, H.z); };
  /** A phone in the fingers of the right hand: its back on them, its screen the way the palm looks. */
  const holdPhone = (p) => { hand(p, -1, 'cup'); Z.set(H.tx, H.ty, H.tz); X.set(H.fx, H.fy, H.fz); Y.crossVectors(Z, X); X.crossVectors(Y, Z); O.set(H.x, H.y, H.z).addScaledVector(Y, 0.009).addScaledVector(Z, 0.028).addScaledVector(X, bodyOf(p) === 'f' ? 0.013 : 0.008); return put(p); };
  /** At the ear. */
  const holdCall = (p) => { hand(p, 0, 'cup'); O.set(H.x, H.y, H.z); Z.set(H.tx, H.ty, H.tz).normalize(); X.set(H.fx, H.fy, H.fz); Y.crossVectors(Z, X).normalize(); X.crossVectors(Y, Z); return put(p); };
  /** For a picture it lies between both hands, the long way across. */
  const holdCamera = (p) => { hand(p, 1, 'cup'); const x = H.x, y = H.y, z = H.z; hand(p, -1, 'cup'); Z.set(x - H.x, y - H.y, z - H.z).normalize(); Y.set(-1, 0, 0).addScaledVector(Z, Z.x).normalize(); X.crossVectors(Y, Z); O.set((x + H.x) / 2, (y + H.y) / 2, (z + H.z) / 2).addScaledVector(Y, -0.012).addScaledVector(X, -0.022); return put(p); };
  function one(p, far) {
    if (p.gone > 0.5 || p.d > far) return; const t = p.open || 0, r = p.r || 0;
    if (t > 0.01 && n < MAX) { hand(p, holds('umbrella', r * 6), 'umbrella'); H.tx += 0.12 * (r - 0.5); H.ty += 0.12 * (((r * 7) % 1) - 0.5); stick(0.25); const i = clothOf((r * 13.7) % 1); tops.setMatrixAt(n, put(p)); tops.setColorAt(n, CLOTH[i][1]); held.setXY(n++, t, i === CLOTH.length - 1 ? 1 : 0); }
    if (p.d < (low ? 18 : 45) && (p.move === 'cup' || p.move === 'cupstand')) { hand(p, -1, 'cup'); stick(0.6 * Math.max(0, Math.min(1, (H.tz - 0.6) / 0.3))); thing(CUPS, put(p), SLEEVE[Math.floor(r * 31) % SLEEVE.length]); }
    else if (p.d < (low ? 24 : 60) && (p.move === 'shop' || p.move === 'shopstand')) { hand(p, -1, 'shop'); const a = p.move === 'shop' ? 0.1 * Math.cos((p.ph || 0) * Math.PI * 2) : 0, l = Math.hypot(H.tx, H.ty) || 1; X.set((H.tx / l) * Math.cos(a), (H.ty / l) * Math.cos(a), a); Z.set(0, 0, 1).addScaledVector(X, -a).normalize(); Y.crossVectors(Z, X); O.set(H.x, H.y, H.z); thing(BAGS, put(p), PAPER[Math.floor(r * 53) % PAPER.length]); }
    else if (p.move === 'guitar' && g < 3) { guitars ||= many(guitarAndCase(), kitMaterial(), 3, true); guitars.setMatrixAt(g++, where(p, 0, 0, 0, 0, 0)); } else if (p.move === 'guide') { hand(p, -1, 'guide'); stick(0.5); thing(FLAG, put(p), C.setHSL((r * 7) % 1, 0.75, 0.42)); }
    else if (HAS_PHONE[p.move] && p.d < (low ? 14 : 34)) thing(PHONE, p.move === 'photo' ? holdCamera(p) : p.move.startsWith('call') ? holdCall(p) : holdPhone(p));
  }
  const me = {
    hands: null, one, hand, holdPhone, H, group, tops, small, thing, get count() { return [n, g, m]; }, begin() { m = 0; },
    draw() { n = g = 0; if (stage.fresh) { const far = low ? 40 : 80; if (stage.walkers) for (const p of stage.walkers) one(p, far); if (stage.still) for (const p of stage.still) one(p, far); } stage.fresh = false; for (const [o, k] of [[tops, n], [guitars, g], [small, m]]) if (o) { o.count = k; o.visible = k > 0; firstOf(o, k); } if (n) held.needsUpdate = true; if (m) kinds.needsUpdate = true; },
  }; return me;
}
