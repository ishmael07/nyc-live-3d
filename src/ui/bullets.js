// Route bullets drawn once into an atlas (map markers) and as inline SVG (panels).
import * as THREE from 'three';
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
export const label = (r) => ({ GS: 'S', FS: 'S', H: 'S', SI: 'SIR', '6X': '6', '7X': '7', FX: 'F' }[r] || r);
export const isDiamond = (r) => /X$/.test(r) && r.length === 2;
export function bulletSVG(net, id, size = 22) {
  const r = net.route(id), t = label(id), fs = t.length > 2 ? 9 : 14.5;
  const shape = isDiamond(id) ? '<path d="M12 .4 23.6 12 12 23.6 .4 12z"/>' : id === 'SI' ? '<rect y="5" width="24" height="14" rx="3"/>' : '<circle cx="12" cy="12" r="11.5"/>';
  return `<svg class="bul" width="${size}" height="${size}" viewBox="0 0 24 24" role="img" aria-label="${t} train"><g fill="${r.c}">${shape}</g><text x="12" y="${12 + fs * 0.36}" text-anchor="middle" font-size="${fs}" fill="${r.t}">${t}</text></svg>`;
}
export function drawBullet(g, net, id, x, y, R) {
  const r = net.route(id), t = label(id); g.fillStyle = r.c; g.beginPath();
  if (isDiamond(id)) { g.moveTo(x, y - R); g.lineTo(x + R, y); g.lineTo(x, y + R); g.lineTo(x - R, y); } else g.arc(x, y, R, 0, 7);
  g.fill(); g.fillStyle = r.t; g.font = `700 ${t.length > 2 ? R * 0.78 : R * 1.3}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const m = g.measureText(t); g.fillText(t, x, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
}
const CW = 128, CH = 64, COLS = 16, ROWS = 32;
export function buildAtlas(net, bus) {
  const c = document.createElement('canvas'); c.width = CW * COLS; c.height = CH * ROWS;
  const g = c.getContext('2d'), index = new Map(); let n = 0;
  const cell = (k, draw) => { if (n >= COLS * ROWS) return; const x = (n % COLS) * CW, y = Math.floor(n / COLS) * CH; draw(x + CW / 2, y + CH / 2); index.set(k, n++); };
  for (const id in net.routes) cell('t:' + id, (x, y) => { g.fillStyle = '#fff'; g.beginPath(); if (isDiamond(id)) { g.moveTo(x, y - 31); g.lineTo(x + 31, y); g.lineTo(x, y + 31); g.lineTo(x - 31, y); } else g.arc(x, y, 29, 0, 7); g.fill(); drawBullet(g, net, id, x, y, isDiamond(id) ? 28 : 26); });
  for (const id of bus.order) cell('b:' + id, (x, y) => {
    const r = bus.route(id), s = r.n.replace('-SBS', '+'); g.font = `700 30px ${FONT}`; const w = Math.min(116, g.measureText(s).width + 22);
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - w / 2 - 3, y - 23, w + 6, 46, 11); g.fill();
    g.fillStyle = /SBS|\+/.test(r.n + id) ? '#0f8fc7' : '#1b4fa0'; g.beginPath(); g.roundRect(x - w / 2, y - 20, w, 40, 8); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(s, x, y + 11, 104);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  return { texture: t, index, COLS, ROWS };
}
