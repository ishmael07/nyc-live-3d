// The ground beyond the streets that are loaded: one wide plate just below street level, so that no bright strip shows between the last street and the houses behind it.
// It is cut out where a piece of street stands and where water lies (the same picture of the shore as the river uses), and takes its tone from a coarse map of parks and woods.
// The same map says where the far trees of the parks stand.
import * as THREE from 'three';
import { W, HEAD, OUT2 } from './shade.js';
import { CS, chunkAt, chunkOrigin } from './tile.js';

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
  return {
    mesh, get ready() { return !!know; },
    /** Trees beyond the loaded streets, or null while the map is still coming. */
    trees: (x, y, from, to, most) => know && farTrees(know.tree, x, y, from, to, most),
    update({ player: p }) { const [i, j] = chunkAt(p.x, p.y), [ox, oy] = chunkOrigin(i, j); mesh.position.x = p.x; mesh.position.y = p.y; U.uGrid.value.set(ox, oy, ((i % G) + G) % G, ((j % G) + G) % G); },
    dispose() { dead = true; mesh.geometry.dispose(); mat.dispose(); mask.dispose(); },
  };
}
