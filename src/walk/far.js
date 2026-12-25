// The ground beyond the streets that are loaded: one wide plate just below street level, so that no bright strip shows between the last street and the houses behind it.
// It is cut out where a piece of street stands and where water lies (the same picture of the shore as the river uses), and takes its tone from a coarse map of parks and woods.
// The same map says where the far trees of the parks stand.
import * as THREE from 'three';
import { W, HEAD, OUT2 } from './shade.js';
import { CS, chunkAt, chunkOrigin } from './tile.js';
import { CUT, GLSL_CUT } from './gfx/cut.js';

const G = 16, one = (f) => { const t = new THREE.DataTexture(new Uint8Array(f === THREE.RedFormat ? [0] : [0, 0]), 1, 1, f); t.needsUpdate = true; return t; };
/** What the plate knows; the small panorama for mirrors (gfx/cube.js) uses it as well. */
export const FAR = { uShore: { value: one(THREE.RedFormat) }, uGreen: { value: one(THREE.RGFormat) }, uShoreB: { value: new THREE.Vector4(0, 0, 1, 1) } };
export const GLSL_FAR = /* glsl */ `uniform sampler2D uShore, uGreen; uniform vec4 uShoreB;
vec2 farAt(vec2 p){ return vec2(p.x-uShoreB.x,uShoreB.y-p.y)/uShoreB.zw; }
float farWater(vec2 p){ vec2 t=farAt(p); return t.x<0.||t.y<0.||t.x>1.||t.y>1.?200.:(texture2D(uShore,t).r-.502)*510.; } // metres from the shore, above 0 in the water
// mean colour of the ground from far off: roadways, sidewalks and yards together, or lawns and woods; w = how open to the sun
vec4 farTone(vec2 p, float winter){ vec2 g=texture2D(uGreen,farAt(p)).rg; float a=vno(p*.021), b=vno(p*.006+9.); vec3 town=mix(vec3(.120,.118,.113),vec3(.176,.171,.160),a*.6+b*.4), lawn=mix(vec3(.070,.102,.029),vec3(.129,.121,.061),winter*(.4+.6*b))*(.95+.3*a), wood=mix(vec3(.052,.070,.026),vec3(.098,.078,.052),winter);
  vec3 c=mix(town,mix(lawn,wood,smoothstep(.45,.95,g.g)),smoothstep(.12,.7,g.r)); float white=uSnow*mix(.42,.9,g.r); return vec4(mix(c*(1.-.38*uWet*(1.-g.r*.5)),vec3(.76,.79,.84),white),mix(.4,1.,g.r)); }`;

let asked = null;
/** Loads the two pictures once; resolves with what the main thread reads itself: tree(x, y) 0..1. */
function maps(base) {
  return (asked ||= fetch(`${base}water.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(async (m) => {
    const T = new THREE.TextureLoader(), get = (f) => new Promise((ok, no) => T.load(base + f, ok, undefined, no)), [s, g] = await Promise.all([get('water.png'), get('green.png')]), N = g.image.width, c = document.createElement('canvas'); c.width = c.height = N;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(g.image, 0, 0); const d = x.getImageData(0, 0, N, N).data, rg = new Uint8Array(N * N * 2); for (let i = 0; i < N * N; i++) { rg[i * 2] = d[i * 4]; rg[i * 2 + 1] = d[i * 4 + 1]; } g.dispose();
    s.flipY = false; s.generateMipmaps = false; s.minFilter = THREE.LinearFilter; s.colorSpace = THREE.NoColorSpace; s.format = THREE.RedFormat; s.needsUpdate = true; // one byte per point
    const t = new THREE.DataTexture(rg, N, N, THREE.RGFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; FAR.uShore.value = s; FAR.uGreen.value = t; FAR.uShoreB.value.set(m.x0, m.y1, m.w, m.h);
    return { tree(px, py) { const i = Math.floor(((px - m.x0) / m.w) * N), j = Math.floor(((m.y1 - py) / m.h) * N); return i < 0 || j < 0 || i >= N || j >= N ? 0 : rg[(j * N + i) * 2 + 1] / 252; } };
  }).catch(() => { asked = null; return null; }));
}

const rnd = (a, b, k) => { const v = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
/** Places for trees in a ring around the player, always the same ones: [x, y, number 0..1], the nearest first, at most `most`. The farther, the wider they stand and the larger they are. */
export function farTrees(tree, x, y, from, to, most) {
  const out = []; for (const [step, a, b, big] of [[13, from, Math.min(to, from * 1.8), 1.05], [21, from * 1.8, to, 1.35]]) {
    if (b <= a) continue; for (let j = Math.floor((y - b) / step); j <= (y + b) / step; j++) for (let i = Math.floor((x - b) / step); i <= (x + b) / step; i++) {
      const px = (i + 0.1 + 0.8 * rnd(i, j, 1)) * step, py = (j + 0.1 + 0.8 * rnd(i, j, 2)) * step, d = Math.hypot(px - x, py - y); if (d < a || d >= b || rnd(i, j, 3) >= tree(px, py) * 1.1) continue; out.push([px, py, rnd(i, j, 4), big, d]);
    }
  }
  if (out.length > most) { out.sort((p, q) => p[4] - q[4]); out.length = most; } return out;
}

// ---------------------------------------------------------------- what stands on the roofs far off: tanks, houses of lifts, masts. Without them the city across the river is a row of boxes
const CELL = 512;
/** Reads skyline.bin (scripts/15_bridges.skyline.mjs): squares of 512 m, for each its things as eight numbers: x, y, foot, width, height, dice, kind, 0. */
export function readSkyline(buf) {
  const d = new DataView(buf), n = d.getUint32(0, true), out = []; let at = 4 + n * 8; for (let k = 0; k < n; k++) { const i = d.getInt16(4 + k * 8, true), j = d.getInt16(6 + k * 8, true), c = d.getUint32(8 + k * 8, true), kinds = [[], [], []]; let top = 0;
    for (let q = 0; q < c; q++, at += 8) { const s = d.getUint16(at + 6, true), z = d.getUint16(at + 4, true) / 10, a = d.getUint16(at, true), b = d.getUint16(at + 2, true); top = Math.max(top, z); kinds[Math.min(2, s >> 14)].push((i + a / 65536) * CELL, (j + b / 65536) * CELL, z, ((s >> 7) & 127) / 20, (s & 127) * 0.3, ((a * 31 + b * 17) & 1023) / 1023); }
    out.push({ x: (i + 0.5) * CELL, y: (j + 0.5) * CELL, top, kinds: kinds.map((v) => new Float32Array(v)) }); } return out;
}
/** Shape of a kind in units of its width and height. part: 0 staves, 1 lid, 2 steel, 3 wall, 4 roof. */
function shape(kind, low) {
  const p = [], n = [], idx = [], v = (x, y, z, a, b, c, part) => { p.push(x, y, z, part); n.push(a, b, c); return p.length / 4 - 1; }, quad = (A, B, C, D, N, part) => { const i = [A, B, C, D].map((q) => v(...q, ...N, part)); idx.push(i[0], i[1], i[2], i[0], i[2], i[3]); };
  if (kind === 0) { const N = low ? 5 : 7, ring = (r, z, nz, part) => Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * 6.28319; return v(Math.cos(a) * r, Math.sin(a) * r, z, Math.cos(a), Math.sin(a), nz, part); }), a = ring(1, 0.36, 0, 0), b = ring(0.95, 0.84, 0, 0), c = ring(1.09, 0.835, 0.9, 1), top = v(0, 0, 1, 0, 0, 1, 1); for (let i = 0; i < N; i++) { idx.push(a[i], a[i + 1], b[i + 1], a[i], b[i + 1], b[i], c[i], c[i + 1], top); }
    for (const [x, y] of [[-0.62, -0.62], [0.62, -0.62], [0.62, 0.62], [-0.62, 0.62]]) for (const [u, w] of [[0.07, 0], [0, 0.07]]) { quad([x - u, y - w, 0], [x + u, y + w, 0], [x + u, y + w, 0.37], [x - u, y - w, 0.37], [w ? 1 : 0, u ? -1 : 0, 0], 2); } }
  else if (kind === 1) { const c = [[-1, -0.8], [1, -0.8], [1, 0.8], [-1, 0.8]], N = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]]; for (let i = 0; i < 4; i++) quad([...c[i], 0], [...c[(i + 1) % 4], 0], [...c[(i + 1) % 4], 1], [...c[i], 1], N[i], 3); quad([...c[0], 1], [...c[1], 1], [...c[2], 1], [...c[3], 1], [0, 0, 1], 4); }
  else for (let i = 0; i < 3; i++) { const a = i * 2.0944, b = a + 2.0944, m = a + 1.0472; quad([Math.cos(a), Math.sin(a), 0], [Math.cos(b), Math.sin(b), 0], [Math.cos(b) * 0.5, Math.sin(b) * 0.5, 1], [Math.cos(a) * 0.5, Math.sin(a) * 0.5, 1], [Math.cos(m), Math.sin(m), 0], 2); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position4', new THREE.BufferAttribute(new Float32Array(p), 4)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n), 3)); g.setIndex(idx); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity); return g;
}
const SKYLINE_VS = /* glsl */ `attribute vec4 position4, aP; attribute vec2 aS; varying vec3 vWpos, vNn; varying float vPart, vR, vH; uniform vec4 uSk; ${GLSL_CUT}
void main(){ float d=distance(aP.xy,uSk.xy), k=(1.-step(.5,cutAt(aP.xy)))*step(45.,d)*(1.-smoothstep(uSk.z*.9,uSk.z,d)), a=aS.y*6.2832, w=max(aP.w,d*uSk.w*step(1.5,position4.w)*step(position4.w,2.5)*step(aP.w,.35)); mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a)); vPart=position4.w; vR=aS.y; vH=position4.z*aS.x;
  vNn=vec3(R*normal.xy,normal.z); vWpos=vec3(aP.xy+R*(position4.xy*w)*k,aP.z+position4.z*aS.x*k); gl_Position=projectionMatrix*viewMatrix*vec4(vWpos,1.); }`;
const SKYLINE_FS = /* glsl */ `varying vec3 vNn; varying float vPart, vR, vH;
void main(){ vec3 V=normalize(uEyeW-vWpos), n=normalize(vNn); if(vPart>1.5&&vPart<2.5&&dot(n,V)<0.) n=-n; float dist=distance(uEyeW,vWpos), px=dist*.0011; vec3 c=vPart<.5?mix(vec3(.150,.112,.082),vec3(.235,.215,.190),vR)*mix(1.,.62+.38*smoothstep(.02,.10,abs(fract(vH*1.6)-.5)),1.-smoothstep(.08,.4,px)):vPart<1.5?vec3(.115,.110,.105):vPart<2.5?vec3(.085,.075,.068):vPart<3.5?mix(vec3(.30,.215,.165),vec3(.40,.38,.34),step(.45,vR))*(.8+.35*fract(vR*7.)):vec3(.17,.165,.155);
  c=mix(c,vec3(.76,.79,.84),uSnow*.85*smoothstep(.4,.8,n.z)); c*=1.-.3*uWet; vec3 amb=volE(vWpos,n)+lampE(vWpos,n)*.5, dir=uSunE*max(dot(n,uSunV),0.)*sunVis(vWpos,n), lu=vec3(.3,.6,.1); gl_FragColor=vec4(c*(amb+dir)*.31831,clamp(dot(amb,lu)/max(dot(amb+dir,lu),1e-4),0.,1.));
  #ifdef TWO
    gB=vec4(octN(n),.85,.03);
  #endif
}`;
/** cells: from readSkyline. The things of the squares in view are copied into the buffers of the graphics card whenever the look has turned or the player has moved. */
export function createSkyline({ low, cells }) {
  const REACH = low ? 1500 : 3600, MOST = low ? [420, 420, 90] : [1700, 1700, 300], U = { ...W, ...CUT, uSk: { value: new THREE.Vector4(0, 0, REACH, low ? 0.0011 : 0.0007) } }, mat = new THREE.ShaderMaterial({ uniforms: U, defines: low ? { OUT2_OFF: 1 } : {}, vertexShader: SKYLINE_VS, fragmentShader: OUT2 + HEAD + SKYLINE_FS, side: THREE.DoubleSide }), group = new THREE.Group(), near = [];
  const sets = MOST.map((most, k) => { const g = shape(k, low), P = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4), S = new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2); P.setUsage(THREE.DynamicDrawUsage); S.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', P); g.setAttribute('aS', S); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 7; m.visible = false; group.add(m); return { most, g, P, S, m }; }); let sx = 1e9, sy = 0, sa = 9, wide = 0;
  const order = (a, b) => a.d - b.d;
  return {
    group, stats: () => ({ things: sets.map((s) => s.g.instanceCount), triangles: sets.reduce((n, s) => n + (s.m.visible ? (s.g.index.count / 3) * s.g.instanceCount : 0), 0) }),
    update(cam, x, y) {
      group.position.set(-x, -y, 0.06); U.uSk.value.x = x; U.uSk.value.y = y; const e = cam.matrixWorld.elements, a = Math.atan2(-e[9], -e[8]), half = Math.min(1.5, Math.atan(1 / cam.projectionMatrix.elements[0]) + 0.35); /* columns 8 and 9: where the camera looks */ if (Math.hypot(x - sx, y - sy) < 40 && Math.abs(((a - sa + 9.42478) % 6.28319) - 3.14159) < 0.25 && Math.abs(half - wide) < 0.1) return; sx = x; sy = y; sa = a; wide = half; const cx = Math.cos(a), cy = Math.sin(a), lim = Math.cos(half);
      near.length = 0; for (const c of cells) { const dx = c.x - x, dy = c.y - y, d = Math.hypot(dx, dy); if (d > REACH + 362 || (d > 700 && (dx * cx + dy * cy) / d < lim - 362 / d)) continue; c.d = d; near.push(c); } near.sort(order);
      sets.forEach((s, k) => { const P = s.P.array, S = s.S.array; let n = 0; for (const c of near) { const v = c.kinds[k]; for (let i = 0; i < v.length && n < s.most; i += 6, n++) { P[n * 4] = v[i]; P[n * 4 + 1] = v[i + 1]; P[n * 4 + 2] = v[i + 2]; P[n * 4 + 3] = v[i + 3]; S[n * 2] = v[i + 4]; S[n * 2 + 1] = v[i + 5]; } if (n >= s.most) break; } s.g.instanceCount = n; s.m.visible = n > 0; s.P.clearUpdateRanges(); s.S.clearUpdateRanges(); s.P.addUpdateRange(0, n * 4); s.S.addUpdateRange(0, n * 2); s.P.needsUpdate = s.S.needsUpdate = true; });
    },
    dispose() { for (const s of sets) s.g.dispose(); mat.dispose(); },
  };
}

export function createFar({ low, streets, bare, base = `${import.meta.env?.BASE_URL || '/'}data/map/` }) {
  const there = new Uint8Array(G * G), mask = new THREE.DataTexture(there, G, G, THREE.RedFormat), U = { ...W, ...FAR, uMask: { value: mask }, uGrid: { value: new THREE.Vector4() }, uWinter: bare }; mask.unpackAlignment = 1; mask.needsUpdate = true;
  const mat = new THREE.ShaderMaterial({ uniforms: U, defines: low ? { OUT2_OFF: 1 } : {}, vertexShader: 'varying vec3 vWpos; void main(){ vec4 q=modelMatrix*vec4(position,1.); vWpos=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }',
    fragmentShader: OUT2 + HEAD + GLSL_FAR + /* glsl */ `uniform sampler2D uMask; uniform vec4 uGrid; uniform float uWinter;
    void main(){ ivec2 k=ivec2(floor((vWpos.xy-uGrid.xy)/${CS.toFixed(6)})); if(max(abs(k.x),abs(k.y))<${G / 2}&&texelFetch(uMask,(k+ivec2(uGrid.zw))&${G - 1},0).r>.5) discard; // a piece of street stands here
      if(farWater(vWpos.xy)>=0.) discard; vec4 c=farTone(vWpos.xy,uWinter); vec3 n=vec3(0.,0.,1.), amb=volE(vWpos,n)*mix(1.,1.7,(c.w-.4)*1.67)+lampE(vWpos,n), dir=uSunE*max(uSunV.z,0.)*c.w*sunVis(vWpos,n); // between houses most of the street lies in the shade
      vec3 lu=vec3(.3,.6,.1); gl_FragColor=vec4(c.rgb*(amb+dir)*.31831,clamp(dot(amb,lu)/max(dot(amb+dir,lu),1e-4),0.,1.));
      #ifdef TWO
        gB=vec4(octN(n),.96,.04);
      #endif
    }` });
  const mesh = new THREE.Mesh(new THREE.RingGeometry(0.01, 12000, 40, 1), mat); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.visible = false; mesh.position.z = -0.06; let know = null, dead = false;
  const at = (c) => (((c.j % G) + G) % G) * G + (((c.i % G) + G) % G); streets.on.add.push((c) => { there[at(c)] = 255; mask.needsUpdate = true; }); streets.on.drop.push((c) => { there[at(c)] = 0; mask.needsUpdate = true; });
  const load = (wait) => maps(base).then((m) => { if (dead) return; if (!m) { setTimeout(load, wait, Math.min(60000, wait * 1.6)); return; } know = m; mesh.visible = true; }); load(4000); // a weak connection: ask again
  let sky = null; const roofs = (wait) => fetch(`${base}skyline.bin`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => { if (dead) return; sky = createSkyline({ low, cells: readSkyline(b) }); mesh.add(sky.group); }).catch(() => { if (!dead) setTimeout(roofs, wait, Math.min(60000, wait * 1.6)); }); roofs(5000);
  return {
    mesh, get ready() { return !!know; }, get skyline() { return sky; },
    /** Trees beyond the loaded streets, or null while the map is still coming. */
    trees: (x, y, from, to, most) => know && farTrees(know.tree, x, y, from, to, most),
    update({ player: p, camera }) { if (camera) sky?.update(camera, p.x, p.y); const [i, j] = chunkAt(p.x, p.y), [ox, oy] = chunkOrigin(i, j); mesh.position.x = p.x; mesh.position.y = p.y; U.uGrid.value.set(ox, oy, ((i % G) + G) % G, ((j % G) + G) % G); },
    dispose() { dead = true; sky?.dispose(); mesh.geometry.dispose(); mat.dispose(); mask.dispose(); },
  };
}
