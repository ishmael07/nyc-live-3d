// Things that jobs move about: boxes, a cake, a drum, letters. One small mesh each, made when it is first needed; one in the player's arms, some on the ground.
import * as THREE from 'three';
import { Kit, kitMaterial } from '../../kit.js';
const MAKE = {
  box: (k) => { k.set(0xb98d5b, 0.9).box(-0.19, -0.25, -0.15, 0.19, 0.25, 0.15, ''); k.set(0xd8c294, 0.5).box(-0.195, -0.028, -0.153, 0.195, 0.028, 0.153, ''); k.set(0xf1efe8, 0.7).box(-0.1, 0.08, 0.15, 0.06, 0.2, 0.152); },
  parcel: (k) => { k.set(0xa97f4e, 0.9).box(-0.14, -0.19, -0.09, 0.14, 0.19, 0.09, ''); k.set(0xe9e6dc, 0.7).box(-0.08, -0.06, 0.09, 0.08, 0.08, 0.092); },
  bag: (k) => { k.set(0xc79f6c, 0.92).box(-0.09, -0.14, -0.17, 0.09, 0.14, 0.15, 't'); k.set(0x8f6d43, 0.95).box(-0.085, -0.135, 0.1, 0.085, 0.135, 0.105); k.set(0xf4f2ea, 0.7).box(-0.092, -0.05, -0.06, -0.09, 0.05, 0.06, ''); },
  cake: (k) => { k.set(0xf6efe9, 0.65).box(-0.23, -0.23, -0.2, 0.23, 0.23, 0.17, ''); k.set(0xf08ba6, 0.5).box(-0.236, -0.02, -0.204, 0.236, 0.02, 0.176, ''); k.box(-0.02, -0.236, -0.204, 0.02, 0.236, 0.176, ''); k.at(0.05, 0.05, 0.19, 0.5).box(-0.09, -0.02, 0, 0.09, 0.02, 0.05, ''); k.at(-0.05, 0.04, 0.19, 2.1).box(-0.09, -0.02, 0, 0.09, 0.02, 0.05, ''); },
  drum: (k) => { k.at(0, 0, 0, 0, Math.PI / 2); k.set(0x9d2027, 0.35, 0.1).turn([[0.36, -0.19], [0.36, 0.19]], 26); k.set(0xe8e2d2, 0.8).turn([[0, 0.2], [0.35, 0.2]], 26); k.turn([[0.35, -0.2], [0, -0.2]], 26); k.set(0xd6d8db, 0.25, 0.9).turn([[0.375, 0.15], [0.375, 0.21], [0.35, 0.21]], 26); k.turn([[0.35, -0.21], [0.375, -0.21], [0.375, -0.15]], 26); },
  letter: (k) => { k.set(0xf3ead2, 0.85).box(-0.055, -0.11, -0.004, 0.055, 0.11, 0.004, ''); k.set(0xa92f2a, 0.6).turn([[0.017, 0.004], [0.014, 0.009], [0, 0.009]], 9); },
  key: (k) => { k.set(0xc79a3b, 0.35, 0.9).box(-0.006, -0.05, -0.004, 0.006, 0.02, 0.004, ''); k.at(0, 0.04, 0).turn([[0.012, -0.004], [0.026, -0.004], [0.026, 0.004], [0.012, 0.004]], 14); k.at().box(0.004, -0.05, -0.004, 0.022, -0.038, 0.004, ''); k.box(0.004, -0.028, -0.004, 0.018, -0.018, 0.004, ''); },
  stool: (k) => { k.set(0x7a5230, 0.75).turn([[0, 0.24], [0.17, 0.24], [0.17, 0.2], [0, 0.2]], 18); for (let i = 0; i < 3; i++) { const a = i * 2.094; k.tube([[Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.21], [Math.cos(a) * 0.17, Math.sin(a) * 0.17, -0.24]], 0.015, 7); } },
  umbrella: (k) => { k.set(0x1b1d22, 0.7).turn([[0.012, -0.42], [0.026, -0.3], [0.03, 0.1], [0.012, 0.22]], 10); k.set(0x5b3a22, 0.4).tube([[0, 0, 0.2], [0, 0, 0.34], [0.02, 0, 0.385], [0.06, 0, 0.385], [0.08, 0, 0.34]], 0.011, 8); },
};
export const DOWN = { box: 0.15, parcel: 0.09, bag: 0.17, cake: 0.2, drum: 0.38, letter: 0.02, key: 0.02, stool: 0.24, umbrella: 0.05 };
export function createProps(group) {
  let mat = null; const geo = new Map(), lying = new Set(); let arms = null, what = '';
  const mesh = (id) => { if (!geo.has(id)) { const k = new Kit(); (MAKE[id] || MAKE.box)(k); geo.set(id, k.done()); } mat ||= kitMaterial(); const m = new THREE.Mesh(geo.get(id), mat); m.castShadow = true; m.receiveShadow = true; return m; };
  return {
    has: (id) => !!MAKE[id], get what() { return what; }, get arms() { return arms; },
    carry(id) { if (arms) { group.remove(arms); arms = null; } what = id || ''; if (id) { arms = mesh(id); group.add(arms); } },
    /** In front of the body, moved every frame. */
    hold(me, on) { if (!arms) return; arms.visible = on; if (!on) return; const small = what === 'letter' || what === 'key', d = small ? 0.34 : what === 'drum' ? 0.5 : 0.42, h = small ? 1.12 : what === 'drum' ? 1.0 : 1.06, bob = me.speed > 0.3 ? Math.sin(performance.now() * 0.0105) * 0.012 : 0; arms.position.set(me.x + Math.cos(me.heading) * d, me.y + Math.sin(me.heading) * d, me.z + h + bob); arms.rotation.set(0, small ? -0.5 : 0, me.heading); },
    lay(id, p, h = 0.4) { const m = mesh(id); m.position.set(p.x, p.y, (p.z ?? 0.15) + (DOWN[id] || 0.15)); m.rotation.z = h; group.add(m); const o = { id, mesh: m, p }; lying.add(o); return o; }, lift(o) { if (!o) return; lying.delete(o); group.remove(o.mesh); },
    update(z) { for (const o of lying) if (o.p.z == null || o.p.rough) { const s = z(o.p); if (s) o.mesh.position.set(s.x, s.y, s.z + (DOWN[o.id] || 0.15)); } }, clean() { for (const o of lying) group.remove(o.mesh); lying.clear(); if (arms) group.remove(arms); arms = null; what = ''; },
  };
}
