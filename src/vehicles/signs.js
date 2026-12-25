// Two texture arrays shared by all vehicles:
//   bullets: route bullets, digits and small decals (drawn once)
//   text:    destination texts at LED resolution (256 x 24), filled on demand and recycled
import * as THREE from 'three';

import { ROUTES, index } from './ids.js';
export { ROUTES, LINE_NAME, BLANK, DIGIT0, layerOf, routeLayer } from './ids.js';

const FONT = '"Helvetica Neue", Helvetica, Arial, "Liberation Sans", sans-serif';
function drawLayer(g, S, key) {
  g.clearRect(0, 0, S, S);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const r = ROUTES[key], c = S / 2;
  if (r) {
    // keep the colour in the transparent corners so mip levels do not get dark edges
    g.fillStyle = r[1] + '05'; g.fillRect(0, 0, S, S);
    g.fillStyle = r[1]; g.beginPath();
    if (r[3]) { g.moveTo(c, 1); g.lineTo(S - 1, c); g.lineTo(c, S - 1); g.lineTo(1, c); g.closePath(); } else g.arc(c, c, c - 2, 0, 7);
    g.fill();
    g.fillStyle = r[2] ?? '#fff';
    const fs = r[0].length > 1 ? S * 0.4 : r[3] ? S * 0.6 : S * 0.74;
    g.font = `bold ${fs}px ${FONT}`;
    g.fillText(r[0], c, c + fs * 0.36);
    return;
  }
  if (key[0] === 'd' && key.length === 2) {
    g.fillStyle = '#ffffff05'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#fff'; g.font = `bold ${S * 1.1}px ${FONT}`;
    g.fillText(key[1], c, S * 0.9);
  } else if (key === 'mta') {
    g.fillStyle = '#0039a605'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#0039a6'; g.beginPath(); g.arc(c, c, c - 2, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.save(); g.translate(c, c); g.transform(1, -0.12, -0.12, 1, 0, 0);
    g.font = `900 ${S * 0.4}px ${FONT}`; g.fillText('MTA', 0, S * 0.14); g.restore();
  } else if (key === 'flag') {
    const y0 = S * 0.22, h = S * 0.56;
    for (let i = 0; i < 13; i++) { g.fillStyle = i & 1 ? '#fff' : '#b22234'; g.fillRect(0, y0 + (h * i) / 13, S, h / 13 + 0.6); }
    g.fillStyle = '#2b2f6b'; g.fillRect(0, y0, S * 0.42, (h * 7) / 13);
    g.fillStyle = '#fff'; for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) g.fillRect(S * (0.04 + a * 0.08), y0 + h * (0.06 + b * 0.12), S * 0.025, S * 0.025);
  } else if (key === 'chair') {
    g.fillStyle = '#1d5fbf'; g.fillRect(0, 0, S, S); g.strokeStyle = '#fff'; g.lineWidth = S * 0.08; g.fillStyle = '#fff';
    g.beginPath(); g.arc(S * 0.45, S * 0.2, S * 0.08, 0, 7); g.fill();
    g.beginPath(); g.moveTo(S * 0.45, S * 0.3); g.lineTo(S * 0.47, S * 0.55); g.lineTo(S * 0.68, S * 0.55); g.lineTo(S * 0.78, S * 0.8); g.stroke();
    g.beginPath(); g.arc(S * 0.44, S * 0.62, S * 0.22, 0.4, 4.2); g.stroke();
  } else if (key === 'sbs') {
    g.fillStyle = '#ffffff05'; g.fillRect(0, 0, S, S); g.fillStyle = '#fff';
    g.fillRect(S * 0.4, S * 0.1, S * 0.2, S * 0.8); g.fillRect(S * 0.1, S * 0.4, S * 0.8, S * 0.2);
  }
}

let bullets, bulletsDone;
export const bulletsReady = () => (bulletTexture(), bulletsDone);
export function bulletTexture() {
  if (bullets) return bullets;
  const S = 128, n = index.size, data = new Uint8Array(S * S * 4 * n);
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d', { willReadFrequently: true });
  bullets = new THREE.DataArrayTexture(data, S, S, n);
  bullets.format = THREE.RGBAFormat; bullets.colorSpace = THREE.SRGBColorSpace;
  bullets.generateMipmaps = true; bullets.minFilter = THREE.LinearMipmapLinearFilter; bullets.magFilter = THREE.LinearFilter;
  bullets.anisotropy = 4;
  const todo = [...index], tex = bullets; // drawn in slices of a few milliseconds
  bulletsDone = new Promise((ok) => { const slice = () => {
    const t0 = performance.now();
    while (todo.length && performance.now() - t0 < 3) { const [k, i] = todo.shift(); drawLayer(g, S, k); const src = g.getImageData(0, 0, S, S).data; for (let y = 0; y < S; y++) data.set(src.subarray(y * S * 4, (y + 1) * S * 4), (i * S + (S - 1 - y)) * S * 4); } // v up
    if (todo.length) setTimeout(slice, 4); else { tex.needsUpdate = true; ok(); }
  }; slice(); });
  return bullets;
}

// ---- destination texts
const TW = 256, TH = 24;
export class TextAtlas {
  constructor(n = 192) {
    this.n = n;
    this.data = new Uint8Array(TW * TH * n);
    const t = this.texture = new THREE.DataArrayTexture(this.data, TW, TH, n);
    t.format = THREE.RedFormat; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.unpackAlignment = 1; t.needsUpdate = true;
    this.map = new Map(); this.used = new Uint32Array(n); this.keys = new Array(n).fill(null);
    this.frame = 1; this.next = 1; this.budget = 0; // layer 0 stays empty
    const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH;
    this.g = cv.getContext('2d', { willReadFrequently: true });
  }
  begin() { this.frame++; this.budget = 3; }
  /** left: written from the left edge instead of about the middle. */
  get(text, left = false) {
    if (!text) return 0;
    const key = left ? `\t${text}` : text; let i = this.map.get(key);
    if (i !== undefined) { this.used[i] = this.frame; return i; }
    if (this.budget-- <= 0) return 0;
    if (this.next < this.n) i = this.next++;
    else { i = 1; for (let k = 2; k < this.n; k++) if (this.used[k] < this.used[i]) i = k; if (this.used[i] === this.frame) return 0; this.map.delete(this.keys[i]); }
    this.map.set(key, i); this.keys[i] = key; this.used[i] = this.frame;
    const g = this.g;
    g.fillStyle = '#000'; g.fillRect(0, 0, TW, TH);
    g.fillStyle = '#fff'; g.textAlign = left ? 'left' : 'center'; g.textBaseline = 'alphabetic';
    let fs = 25; g.font = `bold ${fs}px ${FONT}`;
    const w = g.measureText(text).width, k = Math.min(1, (TW - 6) / w);
    g.save(); g.translate(left ? 3 : TW / 2, TH - 3); g.scale(Math.max(k, 0.62), 1);
    if (k < 0.62) { fs = (25 * k) / 0.62; g.font = `bold ${fs}px ${FONT}`; g.translate(0, -(25 - fs) * 0.35); }
    g.fillText(text, 0, 0); g.restore();
    const src = g.getImageData(0, 0, TW, TH).data;
    for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) this.data[(i * TH + (TH - 1 - y)) * TW + x] = src[(y * TW + x) * 4];
    this.texture.addLayerUpdate(i); this.texture.needsUpdate = true;
    return i;
  }
}
