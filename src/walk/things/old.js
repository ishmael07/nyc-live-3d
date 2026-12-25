// The plain shapes the street had before its models: they stand in for whatever things.*.mdl does not hold or when the files cannot be read. Loaded only then.
import * as THREE from 'three';
import { Herd, Kit, kitMaterial } from '../kit.js';
import { levels } from '../furniture.js';
import { TINTS, boxShape } from '../newsbox.js';
import { firStand, ornament } from '../season.js';
import { parkLevels } from '../parks-set.js';

const make = {
  head() { const k = new Kit(); for (let i = 0; i < 3; i++) { const z = 0.36 * (1 - i); k.set(0xd8a419, 0.5, 0.1).at(0, 0, z).box(-0.1, -0.17, -0.175, 0.09, 0.17, 0.175, ''); k.set(0x101112, 0.6, 0).at(0.09, 0, z, 0, Math.PI / 2, 0).turn([[0.145, 0], [0.15, 0.17]], 14, Math.PI * 0.42, Math.PI * 1.58).turn([[0.15, 0.171], [0.146, 0.001]], 14, Math.PI * 0.42, Math.PI * 1.58); k.at(0.092, 0, z).box(-0.001, -0.15, -0.15, 0.001, 0.15, 0.15, ''); } return k.done(); },
  headfar() { const k = new Kit().set(0xd8a419, 0.5, 0.1).box(-0.1, -0.17, -0.535, 0.09, 0.17, 0.535, ''); k.set(0x101112, 0.6); for (const z of [-0.36, 0, 0.36]) k.quad([0.093, -0.15, z - 0.15], [0.093, 0.15, z - 0.15], [0.093, 0.15, z + 0.15], [0.093, -0.15, z + 0.15]); return k.done(); },
  walkbox: () => new Kit().set(0x17181a, 0.5, 0.3).box(-0.1, -0.22, -0.22, 0.1, 0.22, 0.22, '').done(),
  stop() { const k = new Kit().set(0x7f8586, 0.5, 0.7).box(-0.025, -0.03, 0, 0.0, 0.03, 2.75), oct = (r, x, s) => { const q = k.vert(x, 0, 2.45, s, 0, 0); for (let i = 0; i <= 8; i++) { const a = (i + 0.5) * Math.PI / 4; k.vert(x, Math.cos(a) * r, 2.45 + Math.sin(a) * r, s, 0, 0); } for (let i = 1; i <= 8; i++) s > 0 ? k.i.push(q, q + i, q + i + 1) : k.i.push(q, q + i + 1, q + i); }; k.set(0xdededb, 0.4); oct(0.4, 0.012, 1); k.set(0xa9121c, 0.4); oct(0.375, 0.015, 1); k.set(0x9a9fa1, 0.45, 0.7); oct(0.4, 0.008, -1); return k.done(); },
  post: () => new Kit().set(0x8d9496, 0.45, 0.7).turn([[0.045, 0], [0.04, 3.55], [0, 3.6]], 8).done(),
  steam() { const k = new Kit(); for (let i = 0; i < 6; i++) k.set(i % 2 ? 0xe9e6df : 0xd8571a, 0.55).turn([[0.27, i * 0.42], [0.27, i * 0.42 + 0.42]], 18); return k.set(0x33302c, 0.9).turn([[0.27, 2.52], [0.25, 2.52], [0.25, 2.2]], 18).set(0x2a2a2a, 0.6, 0.4).box(-0.5, -0.5, 0, 0.5, 0.5, 0.06).done(); },
};
/** Shapes from fine to coarse for a list of props.js, how far each goes and which of them throw a shadow; null where there never was one. */
export function oldShape(name, low) {
  const L3 = low ? [6, 20, 75] : [14, 45, 170], TALL = low ? [8, 40, 170] : [18, 80, 420], cast = [true, true, !low], of = (geos, far = L3, c = [true, true, false]) => ({ geos, far, cast: c }), one = (g, far = 170) => of([g], [low ? far / 2 : far], [true]), f = (n, ...a) => levels(n, ...a);
  switch (name) {
    case 'lamps': return of(f('cobra'), TALL, cast); case 'crooks': return of(f('bishop'), TALL, cast); case 'parklamps': return of(parkLevels('lamp', low), low ? [22, 60, 130] : [16, 60, 320], cast); case 'parkbench': return of(parkLevels('bench', low), low ? [16, 40, 90] : [13, 45, 240]);
    case 'signal0': return of(f('signal', 0), TALL, cast); case 'signal1': return of(f('signal', 1), TALL, cast); case 'head': return of([make.head(), make.headfar()], low ? [20, 170] : [35, 420], [true, !low]);
    case 'walkbox': case 'stops': case 'post': case 'steam': return one(make[name === 'stops' ? 'stop' : name](), name === 'steam' ? 300 : 120);
    case 'hydrants': return of(f('hydrant')); case 'mail': return of(f('mail')); case 'meters': return of(f('meter')); case 'racks': return of(f('hoop')); case 'kiosks': return of(f('link')); case 'bins': return of(f('basket')); case 'better': return of(f('better')); case 'belly': return of(f('belly')); case 'stands': return of(f('newsstand')); case 'shelters': return of(f('shelter')); case 'benches': return of(f('bench')); case 'benchlow': return of(f('benchlow'));
    case 'rails': return of(f('railing'), low ? [10, 30, 120] : [16, 45, 260], cast); case 'alarms': return of(f('alarm', false)); case 'alarmold': return of(f('alarm', true)); case 'carts': return of(f('cart'), low ? [12, 40, 90] : [25, 80, 200]); case 'pipes': return of(f('standpipe'), low ? [0, 12, 40] : [12, 35, 90]); case 'drains': return of(f('drain'), low ? [0, 14, 30] : [10, 28, 60], [false, false, false]);
    case 'feast0': case 'feast1': return of([0, 1].map((l) => ornament(+name[5], l)), low ? [10, 110] : [26, 260], [true, false]); case 'firs': return of([0, 1, 2].map(firStand), low ? [10, 35, 90] : [16, 50, 200]); case 'news': return of([boxShape(0, 0), boxShape(0, 1)], low ? [8, 75] : [16, 160], [true, true]);
    default: return null;
  }
}
/** Rows as the old shapes want them: news boxes take their colour from the paper. */
export const oldRow = (name, r) => (name === 'news' ? [r[0], r[1], r[2], r[3], 1, ...TINTS[r[9].paper]] : r);
/** The lamps of the signals without the atlas: small lit panes. The same handles as things.live(). */
export function oldLights(group) {
  const g = new THREE.PlaneGeometry(0.24, 0.24).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), mat = new THREE.MeshBasicMaterial(), M = new THREE.Matrix4(), S = new THREE.Vector3(), C = new THREE.Color(); let m = null;
  const at = (i, c) => { const k = c.kind === 'lens' ? 1 : c.kind === 'hand' || c.kind === 'walk' ? c.k || 1 : 0; M.makeRotationZ(c.h).scale(S.setScalar(k)).setPosition(c.x, c.y, c.z); m.setMatrixAt(i, M); m.setColorAt(i, C.setRGB(c.r ?? 1, c.g ?? 1, c.b ?? 1)); m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; };
  return { set(list) { if (!m || m.instanceMatrix.count < list.length) { m?.removeFromParent(); m?.dispose(); m = new THREE.InstancedMesh(g, mat, Math.max(60, list.length * 2)); m.frustumCulled = false; group.add(m); } m.count = list.length; list.forEach((c, i) => at(i, c)); }, at };
}
/** The posts of the street signs: a U of steel and a tube, one metre high; the ninth number of a row says how high they get. */
export function oldPosts(group) {
  const steel = kitMaterial(), k = new Kit().set(0x8b9092, 0.55, 0.45); k.box(-0.012, -0.022, 0, -0.008, 0.022, 1, 'b').box(-0.012, -0.024, 0, 0.018, -0.02, 1, 'b').box(-0.012, 0.02, 0, 0.018, 0.024, 1, 'b').box(0.015, -0.04, 0, 0.019, -0.02, 1, 'b').box(0.015, 0.02, 0, 0.019, 0.04, 1, 'b');
  return { rail: new Herd(k.done(), steel, group), round: new Herd(new Kit().set(0x868c8e, 0.5, 0.5).turn([[0.038, 0], [0.038, 1], [0, 1.004]], 10).done(), steel, group) };
}
