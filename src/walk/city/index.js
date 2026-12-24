// The real buildings near the player, from official records.
import * as THREE from 'three';
export function createSolids({ quality, base, renderer, streets, lamps, env }) {
  const group = new THREE.Group();
  return { group, update(x, y, eye, dt) {}, setPanels(list) {}, near() { return []; }, top() { return null; }, has() { return false; }, icons: new Map(), loading: 0, ready: true, stats() { return { chunks: 0, buildings: 0, triangles: 0, instances: 0, draws: 0, bytes: 0 }; }, dispose() {} };
}
