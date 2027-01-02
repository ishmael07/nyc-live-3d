// Loose numbers, 256 x 256: one look between four of them is the soft noise that used to cost four hashes. One table for all: the ground (ground/snow.js: nz), walls, roads, rooms and bridges (glsl.js: m_vno).
import * as THREE from 'three';

const dots = new Uint8Array(256 * 256 * 4); { let s = 7; for (let i = 0; i < dots.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) | 0; dots[i] = s >>> 24; } }
export const noise = new THREE.DataTexture(dots, 256, 256); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.magFilter = noise.minFilter = THREE.LinearFilter; noise.needsUpdate = true;
