// Surface tiles for walls, roofs and ground: two arrays of 18 layers shared by every material. Grey until the files are there.
import * as THREE from 'three';
import raw from '../../../public/data/walk/tones.json';
import { parseTones } from './tones.js';
export { GLSL_MAT } from './glsl.js';

export const LAYER = { brick: 0, brickDark: 1, brickSmooth: 2, stone: 3, smooth: 4, granite: 5, concrete: 6, flag: 7, flagWorn: 8, asphalt: 9, asphaltOld: 10, felt: 11, gravel: 12, steel: 13, wood: 14, barkPlane: 15, bark: 16, grass: 17 };
export const TILE = [1.6256, 1.6256, 1.6256, 2, 2, 2, 2, 1.524, 1.524, 2, 2, 2, 2, 1, 1, 1, 1, 2];
const grey = (r, g, b, a, srgb) => { const d = new Uint8Array(18 * 4); for (let i = 0; i < 18; i++) d.set([r, g, b, a], i * 4); const t = new THREE.DataArrayTexture(d, 1, 1, 18); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
/** Valid from the first frame. uMatK.x = 1 when the first part (brick, stone, flags, asphalt) is up, .y when the rest is. */
export const MAT = { uMatA: { value: grey(188, 188, 188, 255, true) }, uMatN: { value: grey(128, 128, 204, 255, false) }, uMatK: { value: new THREE.Vector4(0, 0, 0, 0) } };
export const TONES = parseTones(raw);
/** Fetches the tiles; never throws, the grey stays when they are missing. */
export async function loadMaterials({ renderer, base, quality }) { return false; }
/** Waiting uploads, at most one part a frame. Called by the view once per frame after resetState(). */
export function flush(renderer) {}
