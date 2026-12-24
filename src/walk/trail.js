// The route on the ground: soft dots along the pavement ahead, and a light over the destination.
import * as THREE from 'three';
export function createTrail({ nav, me, streets }) {
  const group = new THREE.Group(), N = 40, M = new THREE.Matrix4(), col = new THREE.Color(0xb07cff);
  const m = new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(1.6), transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -20 }), arrow = new THREE.Shape([[-0.22, 0.26], [0.10, 0], [-0.22, -0.26], [-0.02, -0.26], [0.30, 0], [-0.02, 0.26]].map((p) => new THREE.Vector2(...p)));
  const dots = new THREE.InstancedMesh(new THREE.ShapeGeometry(arrow), m, N); dots.frustumCulled = false; dots.count = 0; dots.renderOrder = 7; group.add(dots);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 60, 32, 1, true).rotateX(Math.PI / 2).translate(0, 0, 30), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: col }, near: { value: 1 } }, vertexShader: 'varying float h; void main(){ h = position.z/60.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; uniform float near; varying float h; void main(){ gl_FragColor = vec4(c*pow(1.-h, 3.)*.75*near, 1.); }' })); beam.visible = false; beam.frustumCulled = false; beam.renderOrder = 8; group.add(beam);
  let t = 0; const g = [0, 0];
  // keep off the road: slide sideways from the middle of the street to the pavement the player is on
  return { group, update({ dt }, inside) {
    const l = nav.leg, r = l?.kind === 'walk' && !inside ? l.route : null; group.visible = !!r; if (!r) return; if ((t -= dt) > 0) return; t = 0.1;
    const far = Math.hypot(l.to[0] - me.x, l.to[1] - me.y); beam.visible = far < 700; beam.material.uniforms.near.value = Math.min(1, Math.max(0.12, (far - 4) / 14)); beam.position.set(l.to[0], l.to[1], 0.1); let n = 0; const side0 = side(r, nav.trip.prog || 0);
    for (let s = Math.ceil(((nav.trip.prog || 0) + 3) / 2.2) * 2.2; s < r.len && n < N && s < (nav.trip.prog || 0) + 80; s += 2.2) { const q = at(r, s); let x = q[0], y = q[1], k = 0; const nx = -Math.sin(q[2]) * side0, ny = Math.cos(q[2]) * side0; while (k < 12 && streets.kerb(x, y, g) < 1.2) { k += 0.6; x = q[0] + nx * k; y = q[1] + ny * k; } if (k >= 12) { x = q[0]; y = q[1]; } M.makeRotationZ(q[2]).setPosition(x, y, streets.height(x, y, 0.2) + 0.03); dots.setMatrixAt(n++, M); } dots.count = n; dots.instanceMatrix.needsUpdate = true;
  } };
  function at(r, s) { let i = 1; const n = r.at.length - 1; while (i < n && r.at[i] < s) i++; const p = r.pts, ax = p[i * 2 - 2], ay = p[i * 2 - 1], bx = p[i * 2], by = p[i * 2 + 1], f = (s - r.at[i - 1]) / (r.at[i] - r.at[i - 1] || 1); return [ax + (bx - ax) * f, ay + (by - ay) * f, Math.atan2(by - ay, bx - ax)]; }
  function side(r, s) { const q = at(r, Math.min(s, r.len)); return Math.sign((me.x - q[0]) * -Math.sin(q[2]) + (me.y - q[1]) * Math.cos(q[2])) || 1; }
}
