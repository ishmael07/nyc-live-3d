// Newspaper boxes at the corners, and the lit posters in bus shelters and kiosks. Every paper and every advertisement is made up.
import { tag } from './tags.js';
import * as THREE from 'three';
import { Kit, GLOW } from './kit.js';
import { shade } from './shade.js';
import { POSTERS, RECTS, loadPosters } from './posters.js';

const { floor } = Math, SANS = '"Helvetica Neue", Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", serif', FAT = 'Impact, "Arial Narrow", "Helvetica Neue", sans-serif';
/** [colour of the box, lettering, name, line below, typeface] */
const PAPERS = [['#a8201c', '#f6efe2', 'CITY WEEKLY', 'free every Wednesday', SERIF], ['#1d4a92', '#ffffff', 'The Borough Post', 'news of all five', SERIF], ['#1f6b46', '#fff4c8', 'HOMES', 'rent and buy · FREE', SANS], ['#d3a017', '#1b1b1c', 'JOBS', 'hiring now · take one', FAT], ['#1c1d20', '#e8e6df', 'after dark', 'music · film · stage', SANS], ['#d9d6cd', '#b3341f', 'LA ESQUINA', 'gratis · todos los jueves', FAT]];
export const KINDS = PAPERS.length;
/** Colour of box k, as numbers for an instance. */
export const TINTS = PAPERS.map(([c]) => { const q = new THREE.Color(c); return [q.r, q.g, q.b]; });

/** Front of every box beside each other: above the window with the paper in it, below the name, with what the street has left on it. */
function drawFronts(W) {
  const H = W * 1.5, c = document.createElement('canvas'); c.width = W * KINDS; c.height = H; const g = c.getContext('2d'); let q = 7; const R = () => (q = (q * 16807) % 2147483647) / 2147483647;
  PAPERS.forEach(([col, ink, name, sub, font], i) => {
    g.save(); g.scale(W / 256, W / 256); g.translate(i * 256, 0); g.beginPath(); g.rect(0, 0, 256, 384); g.clip(); g.fillStyle = col; g.fillRect(0, 0, 256, 384);
    // the window
    g.fillStyle = '#17181a'; g.fillRect(16, 12, 224, 128); const empty = i === 3; g.fillStyle = empty ? '#24221f' : '#dcd8cc'; g.fillRect(26, 22, 204, 110);
    if (!empty) { g.fillStyle = i === 1 ? '#1b3f7f' : '#1a1a1a'; g.font = `700 24px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 128, 38, 190); g.fillRect(32, 52, 192, 1.5); g.font = `800 19px ${SERIF}`; g.fillText(['Rent up again', 'Snow by night?', 'Two rooms, one cat', '', 'The long weekend', 'Fiesta en la 116'][i], 128, 66, 188); const a = g.createLinearGradient(34, 78, 130, 130); a.addColorStop(0, ['#7a8fa8', '#b8c4cc', '#a88d6a', '#000', '#4a2f6a', '#c8743a'][i]); a.addColorStop(1, '#2f3238'); g.fillStyle = a; g.fillRect(34, 80, 92, 52); g.fillStyle = 'rgba(30,30,30,.55)'; for (let k = 0; k < 9; k++) for (const x of [134, 182]) g.fillRect(x, 80 + k * 6, 42 - (k === 8 ? 16 : R() * 5), 2); }
    else { g.fillStyle = '#6d665a'; g.fillRect(70, 108, 60, 20); g.fillStyle = '#8c8577'; g.fillRect(120, 114, 44, 14); }
    const s = g.createLinearGradient(20, 20, 200, 140); s.addColorStop(0, 'rgba(255,255,255,.30)'); s.addColorStop(0.32, 'rgba(255,255,255,.05)'); s.addColorStop(0.36, 'rgba(255,255,255,.16)'); s.addColorStop(0.6, 'rgba(0,0,0,.08)'); s.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = s; g.fillRect(26, 22, 204, 110); g.fillStyle = 'rgba(210,210,205,.8)'; g.fillRect(84, 141, 88, 7); // the handle
    // the name
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; const L = name.split(' '); if (L.length > 1 && i !== 4) { const n = L.length, z = n > 2 ? 40 : 54; L.forEach((t, k) => { g.font = `${font === SERIF ? 700 : 900} ${t.length < 4 ? z * 0.62 : z}px ${font}`; g.fillText(t, 128, 196 + k * z * 0.92, 222); }); } else { g.font = `900 ${i === 4 ? 46 : 76}px ${font}`; g.fillText(name, 128, 222, 226); } g.font = `600 19px ${SANS}`; g.fillText(sub, 128, 322, 220);
    // stickers, pens, scratches, the dirt that splashes up
    for (let k = 0; k < 3 + R() * 3; k++) { g.save(); g.translate(30 + R() * 196, 170 + R() * 190); g.rotate((R() - 0.5) * 0.9); const w = 18 + R() * 32, h = 14 + R() * 24; g.fillStyle = ['#efece4', '#1d1d1f', '#d8432f', '#f0c52a', '#3f8fc4', '#e9e6dd'][floor(R() * 6)]; g.globalAlpha = 0.92; g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = R() < 0.5 ? '#333' : '#fff'; g.globalAlpha = 0.7; g.fillRect(-w * 0.35, -h * 0.2, w * 0.7, h * 0.16); g.fillRect(-w * 0.35, h * 0.1, w * 0.45, h * 0.1); g.restore(); }
    for (let k = 0; k < 2; k++) tag(g, 22 + R() * 80, 236 + R() * 110, 24 + R() * 22, R, { color: ['rgba(20,20,24,.85)', 'rgba(235,235,232,.85)', 'rgba(140,40,45,.8)'][floor(R() * 3)], pen: 2.6 + R() * 2.2 });
    g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 1; for (let k = 0; k < 26; k++) { const x = R() * 256, y = 150 + R() * 230; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 40, y + (R() - 0.5) * 18); g.stroke(); } const d = g.createLinearGradient(0, 250, 0, 384); d.addColorStop(0, 'rgba(48,42,34,0)'); d.addColorStop(1, 'rgba(48,42,34,.55)'); g.fillStyle = d; g.fillRect(0, 250, 256, 134); g.restore();
  });
  return c;
}
/** A body from its outline [x, z], against the clock as seen from -y. */
function extrude(k, P, y0, y1) { const n = P.length; for (let i = 0; i < n; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % n]; k.quad([a, y1, b], [c, y1, d], [c, y0, d], [a, y0, b]); } for (let i = 1; i + 1 < n; i += 2) { const f = P[0], a = P[i], b = P[i + 1], c = P[i + 2] || f; k.quad([f[0], y0, f[1]], [a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y0, c[1]]); k.quad([b[0], y1, b[1]], [a[0], y1, a[1]], [f[0], y1, f[1]], c === f ? [b[0], y1, b[1]] : [c[0], y1, c[1]]); } return k; }
/** Box of sheet steel on a post (kind 0), box of plastic standing on the ground (kind 1). Drawn white: the paper's colour comes with the instance. */
export function boxShape(kind, l) {
  const k = new Kit(); if (kind) { k.set(0xdedede, 0.5); return extrude(k, l ? [[-0.21, 0.03], [0.205, 0.03], [0.198, 0.84], [0.128, 1.14], [-0.21, 1.17]] : [[-0.21, 0.03], [0.205, 0.03], [0.198, 0.84], [0.128, 1.14], [0.03, 1.2], [-0.12, 1.2], [-0.21, 1.12]], -0.225, 0.225).done(); }
  k.set(0x1d1e20, 0.55, 0.5).box(-0.17, -0.17, 0, 0.17, 0.17, 0.03).box(-0.07, -0.07, 0.03, 0.07, 0.07, 0.34); k.set(0xdedede, 0.42, 0.15); extrude(k, [[-0.2, 0.34], [0.198, 0.34], [0.198, 0.84], [0.128, 1.14], [-0.2, 1.16]], -0.22, 0.22); if (!l) { k.set(0xc9c9c9, 0.4, 0.3).box(-0.21, -0.23, 1.15, 0.12, 0.23, 1.175); k.set(0x9c9c9c, 0.4, 0.6).box(0.2, -0.1, 0.835, 0.222, 0.1, 0.85); } return k.done();
}
/** Its pictures: the window, the front and both sides. */
export function boxFaces() { const k = new Kit(), w = 0.21, m = 1 - 150 / 384; k.quad([0.2002, -w, 0.845], [0.2002, w, 0.845], [0.1305, w, 1.137], [0.1305, -w, 1.137], [0, m, 1, 1]); k.quad([0.2, -w, 0.36], [0.2, w, 0.36], [0.2, w, 0.838], [0.2, -w, 0.838], [0, 0, 1, m]); k.quad([0.185, 0.2265, 0.38], [-0.185, 0.2265, 0.38], [-0.185, 0.2265, 0.83], [0.185, 0.2265, 0.83], [0, 0, 1, m]); k.quad([-0.185, -0.2265, 0.38], [0.185, -0.2265, 0.38], [0.185, -0.2265, 0.83], [-0.185, -0.2265, 0.83], [0, 0, 1, m]); return k.done(); }

/** A material for a sheet of pictures: which one is shown stands in the red of the instance colour; faces drawn with u above 2 show the one three further on. `lit`: how strongly it shines at night. */
function sheet(canvas, cols, rows, lit, o) {
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map, ...o }), n = cols * rows;
  /*hill:stand*/ m.onBeforeCompile = (s) => {
    s.uniforms.uGlow = GLOW; s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      #ifdef USE_INSTANCING_COLOR
      { float f=step(1.5,uv.x), n=mod(floor(instanceColor.r+.5)+f*3.,${n}.); vMapUv=vec2((uv.x-2.*f+mod(n,${cols}.))/${cols}.,1.-(floor(n/${cols}.)+1.-uv.y)/${rows}.); }
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow;').replace('#include <color_fragment>', '').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*(${lit.toFixed(2)}*(.08+uGlow));`);
  };
  m.customProgramCacheKey = () => `sheet${cols}x${rows}x${lit}`; return shade(m, { wet: 0.3 });
}
export const frontMaterial = (low) => sheet(drawFronts(low ? 128 : 256), KINDS, 1, 0, { roughness: 0.4 });
/** The upright advertisements of the city: the made-up ones of the big screens (posters.js). Their sheet comes with the first one that is seen; until then the panes are dark. */
const UPRIGHT = POSTERS.map((p, i) => i).filter((i) => POSTERS[i][0] === 1 && POSTERS[i][1] === 2);
export const ADS = UPRIGHT.length;
export function adMaterial(low) {
  const none = new THREE.DataTexture(new Uint8Array([16, 17, 20, 0]), 1, 1); none.colorSpace = THREE.SRGBColorSpace; none.needsUpdate = true; const m = new THREE.MeshStandardMaterial({ map: none, roughness: 0.18 }), U = { uAd: { value: UPRIGHT.map((i) => new THREE.Vector4(...RECTS[i])) }, uInk: { value: UPRIGHT.map((i) => new THREE.Color(POSTERS[i][4])) } }; let asked = false;
  /*hill:stand*/ m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uGlow: GLOW }); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform vec4 uAd[${ADS}]; uniform vec3 uInk[${ADS}]; varying vec3 vInk;`).replace('#include <uv_vertex>', `#include <uv_vertex>
      #ifdef USE_INSTANCING_COLOR
      { float f=step(1.5,uv.x); int n=int(mod(floor(instanceColor.r+.5)+f*7.,${ADS}.)+.5); vec4 r=uAd[n]; vInk=uInk[n]; vMapUv=r.xy+vec2(.004+.992*(uv.x-2.*f),.996-.992*uv.y)*r.zw; }
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow; varying vec3 vInk;').replace('#include <color_fragment>', '').replace('#include <map_fragment>', `{ vec4 t=texture2D(map,vMapUv); float w=clamp(fwidth(t.a)*.7,.1,.5); diffuseColor.rgb*=mix(t.rgb,vInk,smoothstep(.5-w,.5+w,t.a)); }`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*(.12+3.2*uGlow);`);
  };
  m.onBeforeRender = (r) => { if (asked) return; asked = true; loadPosters({ renderer: r, low }).then((t) => { m.map = t; none.dispose(); }); };
  m.customProgramCacheKey = () => 'ads'; return shade(m, { wet: 0.3 });
}
const both = (k, w, h, z, front, back) => { front(k, -w / 2, w / 2, z, z + h, [0.02, 0.01, 0.98, 0.99]); back(k, -w / 2, w / 2, z, z + h, [2.02, 0.01, 2.98, 0.99]); return k.done(); };
/** Both posters of a bus shelter, in the lit case at its end; and both screens of a kiosk. */
export const shelterAds = () => both(new Kit(), 1.04, 2.02, 0.285, (k, a, b, z, t, uv) => { const y = -2.1315, x = 0.02; k.quad([x + a, y, z], [x + b, y, z], [x + b, y, t], [x + a, y, t], uv); }, (k, a, b, z, t, uv) => { const y = -1.9985, x = 0.02; k.quad([x + b, y, z], [x + a, y, z], [x + a, y, t], [x + b, y, t], uv); });
export const kioskAds = () => both(new Kit(), 0.69, 1.5, 1.23, (k, a, b, z, t, uv) => k.quad([0.148, a, z], [0.148, b, z], [0.148, b, t], [0.148, a, t], uv), (k, a, b, z, t, uv) => k.quad([-0.148, b, z], [-0.148, a, z], [-0.148, a, t], [-0.148, b, t], uv));
