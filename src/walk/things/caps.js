// Snow on top of the street things: on the lids of baskets, on mail boxes, hydrants, benches, meters, bags. Nobody drew these caps: each is found by looking at the model from above.
// What faces up and is even enough holds snow; it is as thick as it fell in the middle and rounds off to nothing at the edge, so a slat of a bench carries a low ridge and a mail box a cushion.
//   caps = createCaps({ things, group, low })   caps.update(x, y, on)   every frame; on: does snow lie?
import * as THREE from 'three';
import { shade } from '../shade.js';
import { PACK } from '../pack.js';
import { NOISE } from '../ground/snow.js';

const { max, min, floor, ceil, hypot, abs } = Math, NOT = /^(litter|leaves|plate|banner|guard|sprinkler|cover|walkbox|lens|d\d|walk|hand|steam|wreath|star|post$|stop$|pipe)/;
/** The cap of one kind. layers: its geometries, lv: ranges of one level [[start in bytes, count] | null, ..]. → geometry with `edge`: metres to the rim, and the way to the middle; null when nothing holds. */
export function capOf(layers, lv, most = 44) {
  const T = []; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; layers.forEach((g, i) => { const r = lv[i]; if (!g || !r) return; const I = g.index.array, P = g.attributes.position, from = r[0] / I.BYTES_PER_ELEMENT; for (let q = from; q < from + r[1]; q++) { const x = P.getX(I[q]), y = P.getY(I[q]), z = P.getZ(I[q]); T.push(x, y, z); x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); } }); if (!T.length) return null;
  const s = max(0.012, min(0.09, max(x1 - x0, y1 - y0) / most)), nx = ceil((x1 - x0) / s) + 3, ny = ceil((y1 - y0) / s) + 3, X = x0 - s, Y = y0 - s, N = nx * ny, Z = new Float32Array(N).fill(-1), D = new Float32Array(N), at = (i, j) => j * nx + i;
  for (let q = 0; q < T.length; q += 9) { const ax = T[q], ay = T[q + 1], az = T[q + 2], bx = T[q + 3], by = T[q + 4], bz = T[q + 5], cx = T[q + 6], cy = T[q + 7], cz = T[q + 8], d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (abs(d) < 1e-9) continue; for (let j = max(0, ceil((min(ay, by, cy) - Y) / s)); j <= min(ny - 1, (max(ay, by, cy) - Y) / s); j++) for (let i = max(0, ceil((min(ax, bx, cx) - X) / s)); i <= min(nx - 1, (max(ax, bx, cx) - X) / s); i++) { const px = X + i * s, py = Y + j * s, u = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d, v = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d; if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue; const z = u * az + v * bz + (1 - u - v) * cz; if (z > Z[at(i, j)]) Z[at(i, j)] = z; } }
  const near = (a, b) => abs(Z[a] - Z[b]) < s * 1.15 + 0.004, on = new Uint8Array(N); for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = at(i, j); if (Z[a] < 0.08) continue; on[a] = 1; } // steeper than 49 degrees: it slides off
  D.fill(0); for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = at(i, j); if (on[a]) D[a] = 1e3; } const pass = (j0, dj, i0, di) => { for (let j = j0; j > 0 && j < ny - 1; j += dj) for (let i = i0; i > 0 && i < nx - 1; i += di) { const a = at(i, j); if (!on[a]) continue; for (const [p, q, w] of [[-1, 0, 1], [1, 0, 1], [0, -1, 1], [0, 1, 1], [-1, -1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [1, 1, 1.41]]) { const b = at(i + p, j + q); D[a] = min(D[a], on[b] && near(a, b) ? D[b] + w : w * 0.5); } } }; pass(1, 1, 1, 1); pass(ny - 2, -1, nx - 2, -1); pass(1, 1, nx - 2, -1);
  const id = new Int32Array(N).fill(-1), pos = [], edge = [], idx = []; const v = (i, j) => { const a = at(i, j); if (id[a] >= 0) return id[a]; let gx = 0, gy = 0; for (const [p, q] of [[1, 0], [0, 1]]) { const b = at(i + p, j + q), c = at(i - p, j - q), e = (on[b] && near(a, b) ? D[b] : 0) - (on[c] && near(a, c) ? D[c] : 0); if (p) gx = e / 2; else gy = e / 2; } const l = max(1, hypot(gx, gy)); id[a] = pos.length / 3; pos.push(X + i * s, Y + j * s, Z[a]); edge.push(D[a] * s, gx / l, gy / l); return id[a]; };
  for (let j = 1; j < ny - 2; j++) for (let i = 1; i < nx - 2; i++) { const a = at(i, j), b = a + 1, c = a + nx + 1, d = a + nx; if (!on[a] || !on[b] || !on[c] || !on[d] || !near(a, b) || !near(b, c) || !near(c, d) || !near(d, a) || max(D[a], D[b], D[c], D[d]) < 0.9) continue; const p = v(i, j), q = v(i + 1, j), r = v(i + 1, j + 1), t = v(i, j + 1); idx.push(p, q, r, p, r, t); }
  if (idx.length < 12) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); g.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 3)); g.setIndex(idx); return g;
}
export function createCaps({ things, group, low, uNoi }) {
  const kinds = new Map(), REACH = low ? 14 : 30, U = { ...PACK, uNoi }; let mat = null, lx = 1e9, ly = 0, v = -1, wait = 0, hid = true; const m4 = new THREE.Matrix4();
  function material() {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0 });
    m.userData.hill = 'legs'; /*hill:legs*/ m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform highp sampler2D uNoi; ${NOISE}\nattribute vec3 edge; uniform vec4 uPack; varying vec4 vCap;`)
        .replace('#include <beginnormal_vertex>', 'vec2 at0=instanceMatrix[3].xy-4096.*floor(instanceMatrix[3].xy/4096.)+(mat3(instanceMatrix)*position).xy; float cn=nz(at0*7.)*.6+nz(at0*19.)*.4, cd=max(uPack.x,uPack.y*.8)*(.86-.30*uPack.z)*(.72+.56*cn), cr=.55*cd+.010, cu=1.-min(1.,max(0.,edge.x-.004)/cr), ch=cd*sqrt(max(0.,1.-cu*cu))-.02*uPack.z*cn; vCap=vec4(at0,position.z,ch); vec3 objectNormal=normalize(vec3(-edge.yz*cu*1.6,sqrt(max(.03,1.-cu*cu))));')
        .replace('#include <begin_vertex>', 'vec3 transformed=position+vec3(0.,0.,max(ch,0.)+.002);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform highp sampler2D uNoi; uniform vec4 uPack; ${NOISE}\nvarying vec4 vCap; vec2 capG;`)
        .replace('#include <map_fragment>', '{ float px=max(length(dFdx(vCap.xy)),length(dFdy(vCap.xy))), k=1.-smoothstep(.006,.03,px); vec3 a=nzd(vCap.xy*23.), b=nzd(vCap.xy*71.); if(vCap.w+(a.x-.5)*.008<.0025) discard; capG=(a.yz*23.*.0016+b.yz*71.*.0004)*k; diffuseColor.rgb=mix(vec3(.84,.865,.90),vec3(.70,.71,.73),uPack.z)*(.95+.10*a.x)*mix(.82,1.,smoothstep(.0,.02,vCap.w)); }')
        .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal-(viewMatrix*vec4(capG,0.,0.)).xyz), nonPerturbedNormal=normal;');
    }; m.customProgramCacheKey = () => 'snowcaps'; return shade(m, { wet: 0.2 });
  }
  // two of each: near by with squares of two centimetres, from NEAR metres on with a sixth of the triangles (a shed roof has 139 plates with 1,144 each)
  const NEAR = low ? 5 : 9, herd = (g, name, n = 8) => { const q = new THREE.InstancedMesh(g, (mat ||= material()), n); q.name = name; q.count = 0; q.frustumCulled = false; q.receiveShadow = true; group.add(q); return q; };
  function meshOf(kind) { let q = kinds.get(kind); if (q !== undefined) return q; const k = kind.lv.findIndex((l, i) => l && l.tris < 9000 && i >= kind.from), lv = kind.lv[k < 0 ? kind.lv.length - 1 : k] || [], L = things.meshes.map((m) => m.geometry), g = capOf(L, lv, low ? 24 : 44), far = g && g.index.count > 600 ? capOf(L, lv, low ? 12 : 17) : null; q = g ? [herd(g, `cap ${kind.name}`), far ? herd(far, `cap ${kind.name} far`) : null] : null; kinds.set(kind, q); return q; }
  return {
    kinds, update(x, y, on) {
      if (!on) { if (!hid) { hid = true; for (const L of kinds.values()) for (const q of L || []) if (q) q.visible = false; lx = 1e9; } return; } if (things.state !== 'here') return; if (!hid && --wait > 0) return; if (!hid && v === things.pool.v && hypot(x - lx, y - ly) < 2) return; hid = false; wait = 12; lx = x; ly = y; v = things.pool.v;
      const P = things.pool, A = P.at, M = P.mats.image.data; let fresh = 0; for (const L of kinds.values()) for (const q of L || []) if (q) q.count = 0;
      for (const b of P.blocks) { if (hypot(b.x - x, b.y - y) > b.r + REACH) continue; for (const i of b.ids) { const k = P.kind[i]; const d = hypot(A[i * 4] - x, A[i * 4 + 1] - y); if (!k || P.gone[i] || NOT.test(k.name) || d > REACH) continue; if (!kinds.has(k) && fresh > 1) { wait = 1; v = -1; continue; } if (!kinds.has(k)) fresh++; const L = meshOf(k), at = L?.[1] && d > NEAR ? 1 : 0; let q = L?.[at]; if (!q) continue; if (q.count >= q.instanceMatrix.count) { const n = herd(q.geometry, q.name, q.count * 2); n.instanceMatrix.array.set(q.instanceMatrix.array); n.count = q.count; group.remove(q); q.dispose(); L[at] = q = n; } q.setMatrixAt(q.count++, m4.fromArray(M, i * 16)); } }
      for (const L of kinds.values()) for (const q of L || []) if (q) { q.visible = q.count > 0; q.instanceMatrix.needsUpdate = true; }
    },
    dispose() { for (const L of kinds.values()) for (const q of L || []) if (q) { q.geometry.dispose(); q.dispose(); } mat?.dispose(); },
  };
}
