// Famous buildings with a model of their own.
import * as THREE from 'three';
export function createIcons({ quality, solids, streets }) { const group = new THREE.Group(); return { group, update(x, y, eye, dt) {}, stats() { return { models: 0, triangles: 0 }; }, dispose() {} }; }
