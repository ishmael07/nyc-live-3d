// The live trains and buses belong to the map's picture, where nothing throws a shadow. On foot a few plain boxes stand in for each one close by when the sun shadows
// are drawn: the body and the wheels under it. They are a little smaller than the real thing, so that it does not shade its own sides.
import * as THREE from 'three';

const MAX = 192, IN = 0.07;
/** scene: the walk mode's own. */
export function createHulls(scene) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ visible: false }), MAX); mesh.frustumCulled = mesh.matrixAutoUpdate = false; mesh.count = 0; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.userData.cast = 7; scene.add(mesh); const base = (mesh.userData.hull = new Float32Array(MAX)); // the height of the road under each box, for gfx/field.js
  const A = mesh.instanceMatrix.array; let n = 0, was = 0;
  /** A box along the heading (c, s) and slope p: middle, half length, half width, from z0 to z1 above the rail or road. */
  function box(x, y, z, c, s, p, at, hl, hw, z0, z1) {
    if (n >= MAX) return; const q = Math.sqrt(1 - p * p), l = 2 * hl, w = 2 * hw, h = z1 - z0, m = (z0 + z1) / 2, o = n * 16; base[n++] = z + p * at;
    A[o] = c * q * l; A[o + 1] = s * q * l; A[o + 2] = p * l; A[o + 3] = 0; A[o + 4] = -s * w; A[o + 5] = c * w; A[o + 6] = 0; A[o + 7] = 0; A[o + 8] = -c * p * h; A[o + 9] = -s * p * h; A[o + 10] = q * h; A[o + 11] = 0;
    A[o + 12] = x + c * q * at - c * p * m; A[o + 13] = y + s * q * at - s * p * m; A[o + 14] = z + p * at + q * m; A[o + 15] = 1;
  }
  /** One vehicle: place in metres, half length and width of the body, its belly and roof, how far down its shoulders are round, where the axles are. */
  function add(x, y, z, c, s, p, hl, hw, belly, roof, e, a0, a1) { box(x, y, z, c, s, p, 0, hl - IN, hw - IN, belly + 0.04, roof - e); box(x, y, z, c, s, p, 0, hl - e, hw - e, roof - e - 0.1, roof - IN); box(x, y, z, c, s, p, a0, 0.46, hw - 0.12, 0.02, belly + 0.06); box(x, y, z, c, s, p, a1, 0.46, hw - 0.12, 0.02, belly + 0.06); }
  return { mesh, begin() { n = 0; }, add, end() { mesh.count = n; if (n || was) { mesh.instanceMatrix.clearUpdateRanges(); mesh.instanceMatrix.addUpdateRange(0, n * 16); mesh.instanceMatrix.needsUpdate = true; } was = n; }, dispose() { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose(); } };
}
