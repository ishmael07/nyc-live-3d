// The pictures on the screens of Times Square. Every name and every thing on them is made up: built and lit in scripts/posters/scenes.py, lettered and packed by scripts/posters/sheet.py.
// The sheet has 16 x 8 cells; its alpha holds the lettering, so that the words can stand still while the picture behind them moves.
import * as THREE from 'three';
import { dataUrl } from '../city/source.js';
const COLS = 16, ROWS = 8, BANDS = 4;
/** [cells wide, cells high, the colour that stands for it, name, colour of its words, how it moves (1 slowly nearer or farther, 2 water, 3 cloth, 4 lights that flicker, 5 a drive by), its cell]. Printed by sheet.py. */
export const POSTERS = [
  [1, 1, '#6c3729', 'noctis', '#ffd9a0', 1, 8, 4],
  [1, 1, '#f17a5c', 'pomo', '#ffffff', 1, 9, 4],
  [1, 1, '#382d24', 'terrane', '#f2dcb8', 1, 10, 4],
  [1, 1, '#ec5e62', 'overtone', '#ffffff', 1, 11, 4],
  [1, 1, '#b4ade0', 'larkspur', '#1d1f4a', 1, 12, 4],
  [1, 1, '#ddaac9', 'scoop', '#ffffff', 1, 13, 4],
  [1, 1, '#ee7c92', 'pip', '#7a1640', 1, 14, 4],
  [1, 1, '#63452d', 'cacao', '#ffdcae', 1, 15, 4],
  [1, 1, '#824982', 'starfall', '#fff2c4', 1, 0, 5],
  [1, 1, '#66564b', 'queens', '#ffffff', 4, 1, 5],
  [1, 1, '#87d3c5', 'kite', '#0b4a58', 1, 2, 5],
  [1, 1, '#586385', 'orbitel', '#ffffff', 1, 3, 5],
  [1, 1, '#c65358', 'louder', '#ffffff', 4, 4, 5],
  [1, 1, '#55766e', 'hudson', '#ffffff', 3, 5, 5],
  [1, 1, '#dead7e', 'fern', '#24483a', 1, 6, 5],
  [1, 1, '#ec673e', 'pizza', '#fff4d8', 1, 7, 5],
  [1, 1, '#a07b64', 'noodle', '#ffffff', 1, 8, 5],
  [1, 1, '#9ee9da', 'salt', '#ffffff', 2, 9, 5],
  [1, 1, '#74bf59', 'wren', '#ffffff', 1, 10, 5],
  [1, 1, '#615f69', 'harbor', '#ffffff', 2, 11, 5],
  [1, 1, '#ef5046', 'zest', '#ffffff', 1, 12, 5],
  [1, 1, '#ce9446', 'golong', '#101820', 1, 13, 5],
  [1, 1, '#7da9bf', 'paper', '#ffffff', 1, 14, 5],
  [1, 1, '#f06063', 'bloomwell', '#ffffff', 1, 15, 5],
  [2, 1, '#ec4849', 'bloomwell', '#ffffff', 1, 2, 2],
  [2, 1, '#e14042', 'overtone', '#ffffff', 1, 4, 2],
  [2, 1, '#ad9dd9', 'larkspur', '#1d1f4a', 1, 6, 2],
  [2, 1, '#e17087', 'pip', '#7a1640', 1, 8, 2],
  [2, 1, '#613f28', 'cacao', '#ffdcae', 1, 10, 2],
  [2, 1, '#393d77', 'meridian', '#ffffff', 5, 12, 2],
  [2, 1, '#6b594a', 'queens', '#ffffff', 4, 14, 2],
  [2, 1, '#92d4c4', 'kite', '#0b4a58', 1, 2, 3],
  [2, 1, '#68b249', 'wren', '#ffffff', 1, 4, 3],
  [2, 1, '#88747f', 'nightshift', '#ffffff', 1, 6, 3],
  [2, 1, '#909fae', 'paper', '#ffffff', 1, 8, 3],
  [2, 1, '#c04d3f', 'copper', '#ffffff', 1, 10, 3],
  [2, 1, '#b77f41', 'golong', '#101820', 1, 12, 3],
  [2, 1, '#e38f2f', 'oka', '#1a2350', 1, 14, 3],
  [2, 1, '#e87d57', 'pizza', '#fff4d8', 1, 0, 4],
  [2, 1, '#c2a685', 'halcyon', '#ffffff', 2, 2, 4],
  [2, 1, '#ee6c4f', 'pomo', '#ffffff', 1, 4, 4],
  [2, 1, '#b57648', 'wildtrack', '#fff4dc', 1, 6, 4],
  [1, 2, '#853e2f', 'noctis', '#ffd9a0', 1, 0, 0],
  [1, 2, '#ef8264', 'pomo', '#ffffff', 1, 1, 0],
  [1, 2, '#74bd67', 'juniper', '#ffffff', 1, 2, 0],
  [1, 2, '#3e322a', 'terrane', '#f2dcb8', 1, 3, 0],
  [1, 2, '#ed6b6d', 'bloomwell', '#ffffff', 1, 4, 0],
  [1, 2, '#dbaac4', 'scoop', '#ffffff', 1, 5, 0],
  [1, 2, '#925380', 'starfall', '#fff2c4', 1, 6, 0],
  [1, 2, '#4a6c65', 'hudson', '#ffffff', 3, 7, 0],
  [1, 2, '#dcaf84', 'fern', '#24483a', 1, 8, 0],
  [1, 2, '#caa889', 'noodle', '#ffffff', 1, 9, 0],
  [1, 2, '#887983', 'nightshift', '#ffffff', 1, 10, 0],
  [1, 2, '#b47851', 'wildtrack', '#fff4dc', 1, 11, 0],
  [1, 2, '#864847', 'dances', '#ffffff', 3, 12, 0],
  [1, 2, '#7c665a', 'ferry', '#ffe8bc', 2, 13, 0],
  [1, 2, '#e69c43', 'oka', '#1a2350', 1, 14, 0],
  [1, 2, '#d59759', 'orle', '#ffffff', 1, 15, 0],
  [1, 2, '#615d6a', 'harbor', '#ffffff', 2, 0, 2],
  [1, 2, '#eb655c', 'zest', '#ffffff', 1, 1, 2],
  [4, 1, '#393e7c', 'meridian', '#ffffff', 5, 0, 6],
  [4, 1, '#775385', 'starfall', '#fff2c4', 1, 4, 6],
  [4, 1, '#cfb48f', 'halcyon', '#ffffff', 2, 8, 6],
  [4, 1, '#ad7ec8', 'flow', '#ffffff', 3, 12, 6],
];
/** Where each picture lies in the sheet, and under them the bands of running news. */
export const RECTS = [...POSTERS.map(([w, h, , , , , x, y]) => [x / COLS, y / ROWS, w / COLS, h / ROWS]), ...Array.from({ length: BANDS }, (_, i) => [0, (ROWS - 1 + i / BANDS) / ROWS, 1, 1 / BANDS / ROWS])];

/** Fetches the sheet; without it the screens show plain colours with a name. */
export async function loadPosters({ renderer, low }) {
  const base = new URL('./', document.baseURI).href, set = (t) => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = low ? 4 : 8; t.needsUpdate = true; return t; };
  for (let n = 0; n < 3; n++) try {
    const { KTX2Loader } = await import('three/addons/loaders/KTX2Loader.js'), mgr = new THREE.LoadingManager(); mgr.setURLModifier((u) => (/^(blob|data):/.test(u) ? u : dataUrl(u))); const ld = new KTX2Loader(mgr).setTranscoderPath(`${base}data/walk/basis/`).setWorkerLimit(1).detectSupport(renderer);
    try { return set(await ld.loadAsync(`${base}data/walk/posters.${low ? 'low' : 'high'}.ktx2`)); } finally { ld.dispose(); }
  } catch (e) { console.info('The pictures of the big screens are missing:', e?.message || e); await new Promise((r) => setTimeout(r, 4000 * (n + 1))); }
  const c = document.createElement('canvas'), k = 128; c.width = COLS * k; c.height = ROWS * k; const g = c.getContext('2d'); g.fillStyle = '#0a0a0e'; g.fillRect(0, 0, c.width, c.height); g.textAlign = 'center'; for (const [w, h, col, name, ink, , x, y] of POSTERS) { g.fillStyle = col; g.fillRect(x * k, y * k, w * k, h * k); g.fillStyle = ink; g.font = `800 ${w * 20}px Arial`; g.fillText(name, (x + w / 2) * k, (y + h / 2) * k, w * k * 0.9); }
  const t = new THREE.CanvasTexture(c); t.flipY = false; return set(t);
}
