// The screens of Times Square for the map from above: the very ones the walk mode hangs up (src/walk/billboards.js), as panels with a place, a size and the picture that shows most of the time.
// Run again when the walk mode's list changes: node scripts/22_map_screens.mjs   (writes src/city/screens.json, 0.1 s; test/map-screens.test.js says when it is due)
import fs from 'node:fs';
import { great, arrange, choose, fit, NEWS, PAIRS } from '../src/walk/billboards.js';
import { POSTERS, RECTS } from '../src/walk/posters.js';

/** One row a screen: x, y, z of its middle, direction to the right (radians), width, height, how far it stands out; which part of the picture (from, to), how much of the picture's width and height fits; the picture (POSTERS; over them: running news). */
export function rows(fronts) {
  const G = great(), all = [...G]; for (const F of fronts) all.push(...arrange(F, G).boards); const done = []; const r = (v, k = 100) => Math.round(v * k) / k;
  for (const b of all) { if (b.shape !== NEWS) { const a = b.twin || b.mate; if (a) { b.pair = a.pair; b.flip = a.flip; b.look = a.look; } else choose(b, done); } done.push(b); }
  return all.map((b) => { const news = b.shape === NEWS, f = news ? [1, 1, 1, 1, 0.5] : fit(b.shape, (b.len || b.w / (b.u1 - b.u0)) / b.H, b.flat), pic = news ? POSTERS.length + b.pair : PAIRS[b.shape][b.pair][b.flip ? 1 : 0]; return [r(b.x), r(b.y), r(b.z), r(Math.atan2(b.ty, b.tx), 1e4), r(b.w), r(b.H), r(b.D), r(b.u0, 1e3), r(b.u1, 1e3), r(f[0], 1e3), r(f[1], 1e3), pic, r(f[2], 1e3), r(f[3], 1e3), r(f[4], 1e3)]; });
}
export const fronts = () => JSON.parse(fs.readFileSync(new URL('../test/fixtures/square-fronts.json', import.meta.url))).chunks;
export const text = (R) => `{"about":"Screens of Times Square seen from above, written by scripts/22_map_screens.mjs. A row: x, y, z, direction, width, height, depth, from, to, fit across, fit up, picture, how much smaller its words are across and up, where their middle stands. A picture: its main colour, the colour of its words, where it lies in the sheet","pictures":${JSON.stringify(RECTS.map((r, i) => [POSTERS[i]?.[2] || '#e0912c', POSTERS[i]?.[4] || '#ffffff', ...r.map((v) => +v.toFixed(5))]))},"rows":[\n${R.map((q) => JSON.stringify(q)).join(',\n')}\n]}\n`;
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) { const R = rows(fronts()); fs.writeFileSync(new URL('../src/city/screens.json', import.meta.url), text(R)); console.log(R.length, 'screens'); }
