// Speed limits other than the city's 25 mph, for the small sign beside the speed: NYC Open Data, "VZV Speed Limits" of the Department of Transportation (5mad-ntua). Run by hand:
//   node scripts/15_limits.mjs            asks the city's server and writes public/data/walk/limits.bin (about 80 KB)
//   node scripts/15_limits.mjs file.json  takes an answer that is already here
// The file: for each limit [mph: 1 byte, number of cells: 3 bytes, then the cells in rising order as differences, 7 bits a byte]. A cell is 25 m wide and knows the direction of the street in four steps: src/walk/nav/limits.js.
import { readFileSync, writeFileSync } from 'node:fs';
import { toLocal } from '../src/geo.js';
import { cellOf } from '../src/walk/nav/limits.js';
const URL_ = 'https://data.cityofnewyork.us/resource/5mad-ntua.json?$select=the_geom,postvz_sl&$where=postvz_sl%20not%20in(0,25)&$order=:id&$limit=60000';
const rows = process.argv[2] ? JSON.parse(readFileSync(process.argv[2])) : await fetch(URL_).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`The city's server says ${r.status}`)))), by = new Map(), all = new Map();
for (const r of rows) {
  const v = Math.round(+r.postvz_sl); if (!(v >= 5) || v === 25) continue;
  for (const line of r.the_geom?.coordinates || []) {
    const p = line.map((q) => toLocal(q[0], q[1])); let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); const rim = L > 40 ? 12 : L / 2 - 1; // the corner belongs to both streets, so it is left out
    let s = 0; for (let i = 1; i < p.length; i++) { const [ax, ay] = p[i - 1], [bx, by_] = p[i], d = Math.hypot(bx - ax, by_ - ay); if (d < 0.01) continue; const n = Math.ceil(d / 8), h = Math.atan2(by_ - ay, bx - ax); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, at = s + t * d; if (at < rim || at > L - rim) continue; const c = cellOf(ax + (bx - ax) * t, ay + (by_ - ay) * t, h) * 2 + (v >= 40 ? 1 : 0); if (!(all.get(c) >= v)) all.set(c, v); } s += d; }
  }
}
for (const [c, v] of all) { const a = by.get(v); if (a) a.push(c); else by.set(v, [c]); }
const out = []; for (const v of [...by.keys()].sort((a, b) => a - b)) { const a = by.get(v).sort((x, y) => x - y); out.push(v, a.length & 255, (a.length >> 8) & 255, a.length >> 16); let last = 0; for (const c of a) { let d = c - last; last = c; while (d > 127) { out.push((d % 128) | 128); d = Math.floor(d / 128); } out.push(d); } console.log(`${v} mph: ${a.length} cells`); }
writeFileSync(new URL('../public/data/walk/limits.bin', import.meta.url), Uint8Array.from(out)); console.log(`${out.length} bytes`);
