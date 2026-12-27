// The coloured lines of the subway and the chosen bus route, while the walk draws the ground under them: flat bands a little above the street, behind the houses like everything else on the ground. The map's own bands lie below our picture and cannot be seen then.
import * as THREE from 'three';

const { hypot, max, min, abs } = Math, REACH = 620;
/** A band of width w along a line of [x, y, x, y, ...], moved to its right by `off` metres: only the pieces within reach of (cx, cy). Points to P, triangles to I. */
export function band(p, w, off, cx, cy, reach, z, P, I) {
  const n = p.length / 2; let open = false; const side = (i) => { const a = max(0, i - 1), b = min(n - 1, i + 1), dx = p[b * 2] - p[a * 2], dy = p[b * 2 + 1] - p[a * 2 + 1], l = hypot(dx, dy) || 1; return [dy / l, -dx / l]; }, put = (i) => { const [nx, ny] = side(i), x = p[i * 2] + nx * off, y = p[i * 2 + 1] + ny * off; P.push(x - (nx * w) / 2, y - (ny * w) / 2, z, x + (nx * w) / 2, y + (ny * w) / 2, z); };
  for (let i = 0; i + 1 < n; i++) {
    const ax = p[i * 2] - cx, ay = p[i * 2 + 1] - cy, bx = p[i * 2 + 2] - cx, by = p[i * 2 + 3] - cy, dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, k = max(0, min(1, -(ax * dx + ay * dy) / l2)); if (hypot(ax + dx * k, ay + dy * k) > reach) { open = false; continue; }
    if (!open) { put(i); open = true; } put(i + 1); const q = P.length / 3; I.push(q - 4, q - 3, q - 1, q - 4, q - 1, q - 2);
  }
}
export function createLines({ view, lines, shapes, shown }) {
  const group = new THREE.Group(), looks = new Map(), at = { x: 1e9, y: 0, d: 1, key: '' }; group.name = 'lines of the map'; group.visible = false; view.scene.add(group);
  const wearOf = (c, a) => { const k = `${c}|${a}`; let m = looks.get(k); if (!m) looks.set(k, (m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: a, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }))); return m; }, clear = () => { for (const m of [...group.children]) { m.geometry.dispose(); m.removeFromParent(); } };
  const add = (P, I, c, a, order) => { if (!I.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const m = new THREE.Mesh(g, wearOf(c, a)); m.renderOrder = order; m.userData.still = true; m.userData.cast = 0; group.add(m); };
  return {
    group, show(v) { group.visible = v; },
    /** (x, y): the place looked at, d: how far away the eye is, snow: how deep it lies, metres: the bands lie on top of it. */
    update(x, y, d, snow = 0) {
      group.position.z = snow > 0.005 ? snow + 0.04 : 0; const s = shown(), route = s.bus ? shapes(s.bus) : [], key = `${s.line}|${s.bus}|${route.length}`; if (key === at.key && hypot(x - at.x, y - at.y) < 120 && abs(Math.log(d / at.d)) < 0.35) return; Object.assign(at, { x, y, d, key }); clear(); const w = max(0.9, min(3.4, d * 0.0105));
      const by = new Map(); for (const l of lines) { if (l.box[0] > x + REACH || l.box[2] < x - REACH || l.box[1] > y + REACH || l.box[3] < y - REACH) continue; let q = by.get(l.c); if (!q) by.set(l.c, (q = [[], []])); band(l.p, w, (l.o || 0) * w, x, y, REACH, 0.2, q[0], q[1]); }
      for (const [c, [P, I]] of by) add(P, I, c, s.line === true || (s.line && s.line !== c) ? 0.14 : s.line ? 0.9 : 0.55, 30); { const P = [], I = [], P1 = [], I1 = []; for (const p of route) { band(p, w * 1.5, 0, x, y, REACH, 0.21, P1, I1); band(p, w, 0, x, y, REACH, 0.22, P, I); } add(P1, I1, '#ffffff', 0.5, 31); add(P, I, '#1b62c9', 0.7, 32); }
    },
    dispose() { clear(); for (const m of looks.values()) m.dispose(); group.removeFromParent(); },
  };
}
