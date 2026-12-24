// Which buildings the new, detailed layer draws: the old city folds these away. A mask of the ground around the player.
import * as THREE from 'three';

const one = new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat); one.needsUpdate = true;
export const CUT = { uCut: { value: one }, uCutK: { value: new THREE.Vector4(1 / 2048, 900, 0, 0) }, uCutP: { value: new THREE.Vector2() } };
export const RINGS = new Map();
export function initCut({ cell = 1 } = {}) { CUT.uCutK.value.x = 1 / (2048 * cell); }
/** rings: [[outer, hole, ...], ...] in world metres for the buildings drawn by `key` from this frame on; null gives them back. */
export function setCut(key, rings) { if (rings) RINGS.set(key, rings); else RINGS.delete(key); }
export function clearCut() { RINGS.clear(); CUT.uCutK.value.z = 0; }
export function flushCut(renderer) {}
export const GLSL_CUT = /* glsl */ `uniform sampler2D uCut; uniform vec4 uCutK; uniform vec2 uCutP;
float cutAt(vec2 w){ vec2 d=abs(w-uCutP); if(uCutK.z<.5||max(d.x,d.y)>uCutK.y) return 0.; return step(.5,texture2D(uCut,w*uCutK.x).r); }
`;
