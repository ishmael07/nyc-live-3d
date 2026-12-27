// The bodies of people on the graphics card: one look = one mesh with its levels, two pictures, a small mask and the shapes of the face. The files come from scripts/people/bake.py.
import * as THREE from 'three';
import { address, loadPicture } from '../assets/index.js';
import { createWork } from '../work.js';
import { bodyMaterial, farMaterial, farGeometry, crowdOf, CLOTH, PARTS } from './skin.js';

let work = null, no = 0; const wait = new Map();
const ask = (path, o = {}) => new Promise((ok, bad) => { if (!work) { work = createWork(() => new Worker(new URL('./people.worker.js', import.meta.url), { type: 'module' })); work.onmessage = ({ data: { id, m, no: e } }) => { const w = wait.get(id); wait.delete(id); if (m) w?.[0](m); else w?.[1](new Error(e)); }; } wait.set(++no, [ok, bad]); work.postMessage({ id: no, url: address(path), ...o }); });
const pixels = (data, w, h, linear, o = {}) => { const t = Object.assign(new THREE.DataTexture(data, w, h, THREE.RGBAFormat), o); t.minFilter = t.magFilter = linear ? THREE.LinearFilter : THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
const plain = { value: null }, flat = { value: null }, weave = { value: null }; let weaving = false;
const dot = (...c) => pixels(new Uint8Array(c), 1, 1, false);

/** What each part is made of when the look does not say so: names of CLOTH. */
const USUAL = { skin: 'skin', scalp: 'skin', card: 'skin', eye: 'skin', lash: 'skin', mouth: 'skin', top: 'cotton', bottom: 'cotton', shoe: 'leather', coat: 'wool', hat: 'knit', scarf: 'knit', bag: 'leather', hard: 'hard', glove: 'leather', fur: 'fleece' };

/** m: what the worker made of a .mdl. bones, outfits: textures shared by the crowd. small: half-size pictures. cloth: other names for what a part is made of. */
export function makeBody(name, m, { path = `walk/people/${name}`, small = false, cloth: other = null } = {}) {
  const { info } = m, g = new THREE.BufferGeometry(), at = (k, a, n, unit) => g.setAttribute(k, new THREE.BufferAttribute(a, n, unit)); at('position', m.position, 3, false); at('normal', m.normal, m.normal.length / m.n, true); at('uv', m.uv, 2, true); at('aTan', m.tan, 4, true); at('aBone', m.bone, 4, false); at('aWeight', m.weight, 4, false); at('aPart', m.part, 2, false);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0.92), 1.15); g.boundingBox = new THREE.Box3(new THREE.Vector3(-0.5, -0.6, 0), new THREE.Vector3(0.6, 0.6, 1.84));
  const index = m.levels.map((l) => new THREE.BufferAttribute(l, 1)), cloth = { ...USUAL, ...info.cloth, ...other }, kind = PARTS.map((p) => CLOTH[cloth[p]] || CLOTH.cotton), [W, H] = info.size;
  plain.value ||= dot(170, 150, 140, 255); flat.value ||= dot(128, 128, 128, 128);
  const U = {
    uMap: { value: plain.value }, uNor: { value: flat.value }, uMask: { value: pixels(m.mask.data, m.mask.w, m.mask.h, true) }, uShape: { value: pixels(m.shape.data, m.shape.w, m.shape.h, false, { type: THREE.ByteType, internalFormat: 'RGBA8_SNORM' }) }, uWeave: weave,
    uHead: { value: new THREE.Vector4(m.heads, info.move, m.shape.w, 0) }, uSize: { value: new THREE.Vector4(W, H, info.ppm || 528, info.ball) }, uLid: { value: new THREE.Vector4(...info.lids.slice(0, 4)) }, uLip: { value: new THREE.Vector4(info.lids[4], info.lids[5], 0, 0) }, uIris: { value: new THREE.Vector3(...info.iris) }, uEye: { value: info.eyes.map((e) => new THREE.Vector3(...e)) },
    uKind: { value: kind.map((k) => new THREE.Vector4(k[0], k[1], k[2], k[3])) }, uStrong: { value: kind.map((k) => k[4]) }, uTone: { value: PARTS.map((p) => new THREE.Vector3(...(info.tone[p] || [0.3, 0.3, 0.3]))) }, uHair: { value: new THREE.Vector3(...(info.tone.hair || [0.05, 0.035, 0.025])) },
  };
  const body = { name, info, geo: g, index, U, mats: new Map(), pic: { half: null, full: null }, ready: false, half: false, fine: m.fine, heads: m.heads,
    /** The material for one crowd: level 'fine' | 'mid' | 'lean'. */
    material(bones, outfits, level) { const k = `${level}|${bones.id}`; let q = body.mats.get(k); if (!q) body.mats.set(k, (q = bodyMaterial(bones, outfits, U, level))); return q; },
    /** The mesh of a level for up to n people. */
    crowd: (n, level) => crowdOf(g, n, index[Math.min(level, index.length - 1)]),
    /** The triangles of a level whose first point keep(part, is it one of the head, height in the bind pose) says yes to. */
    some(level, keep) { const I = index[Math.min(level, index.length - 1)].array, P = m.part, Z = m.position, out = []; for (let i = 0; i < I.length; i += 3) if (keep(P[I[i] * 2], I[i] < m.heads, Z[I[i] * 3 + 2])) out.push(I[i], I[i + 1], I[i + 2]); return new THREE.BufferAttribute(new I.constructor(out), 1); },
    /** Fetches the colours and the relief at half or full size; they are not worn before use(). → the two textures, to be sent to the graphics card one by one */
    async fetch(renderer, half = small) { const k = half ? 'half' : 'full', s = half ? '.s' : ''; if (body.pic[k]) return body.pic[k]; const [c, n] = await Promise.all([loadPicture(renderer, `${path}_c${s}.ktx2`, { srgb: true, aniso: half ? 4 : 8, whole: false }), loadPicture(renderer, `${path}_n${s}.ktx2`, { srgb: false, aniso: half ? 2 : 4, whole: false })]); if (body.dead) { c.dispose(); n.dispose(); return []; } return (body.pic[k] = [c, n]); },
    use(half = small) { const q = body.pic[half ? 'half' : 'full']; if (!q) return false; U.uMap.value = q[0]; U.uNor.value = q[1]; body.half = half; return (body.ready = true); },
    drop(half) { const k = half ? 'half' : 'full', q = body.pic[k]; if (!q) return; body.pic[k] = null; if (U.uMap.value === q[0]) { U.uMap.value = plain.value; U.uNor.value = flat.value; body.ready = false; body.use(!half); } for (const t of q) t.dispose(); },
    /** Colours and relief at once; until they are there everything is grey. */
    async paint(renderer, half = small) { await body.fetch(renderer, half); if (body.dead) return; body.use(half); body.drop(!half); },
    /** What has to go to the graphics card besides the pictures. */ get rest() { return [U.uMask.value, U.uShape.value]; },
    dispose() { body.dead = true; g.dispose(); for (const { mat, depth } of body.mats.values()) { mat.dispose(); depth.dispose(); } for (const q of [body.pic.half, body.pic.full]) for (const t of q || []) t.dispose(); for (const t of body.rest) t.dispose(); } };
  return body;
}
/** o.fine: with one more level, twice as fine, before the first */
export async function loadBody(name, o = {}) { return makeBody(name, await ask(`${o.path || `walk/people/${name}`}.mdl`, { fine: !!o.fine }), o); }
/** Everybody far away: the coarse bodies of all looks in one texture, their colours in one array picture (scripts/people/all.py). → { rows: { look: number }, material(bones, outfits), geometry(n) } */
export async function loadCrowd(renderer, path = 'walk/people/crowd') {
  const [m, map] = await Promise.all([ask(`${path}.mdl`, { all: true }), loadPicture(renderer, `${path}_c.ktx2`, { srgb: true, aniso: 2, whole: false })]), t = new THREE.DataTexture(m.data, m.w, m.h, THREE.RGBAIntegerFormat, THREE.UnsignedIntType); t.internalFormat = 'RGBA32UI'; t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; const U = { uFar: { value: t }, uFarMap: { value: map } };
  return { rows: Object.fromEntries(m.names.map((n, i) => [n, i])), corners: m.corners, U, material: (bones, outfits) => farMaterial(bones, outfits, U), geometry: (n) => farGeometry(m.corners, n) };
}
/** The fine structures of skin and cloth, one array picture for everybody. */
export function loadWeave(renderer, path = 'walk/people/weave.ktx2') { if (weaving) return weaving; const px = new Uint8Array(9 * 4).fill(128), t = new THREE.DataArrayTexture(px, 1, 1, 9); for (let i = 0; i < 9; i++) px[i * 4 + 3] = 255; t.needsUpdate = true; weave.value ||= t; return (weaving = loadPicture(renderer, path, { srgb: false, repeat: true, aniso: 4, whole: false }).then((q) => { weave.value = q; }, () => { weaving = false; })); }
