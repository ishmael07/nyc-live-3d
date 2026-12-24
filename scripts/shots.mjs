// Photographs fixed street corners in walk mode, the same way every time, and writes numbers next to the pictures.
// node scripts/shots.mjs [--only v1,m1] [--q high|low] [--light day|dusk|night] [--size 1000x600] [--port 5199] [--out DIR] [--radius 170] [--probe]
// Needs the dev server (npm run dev) and Playwright, which is not a dependency of the site.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright'), arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]?.startsWith('--') || process.argv[i + 1] == null ? true : process.argv[i + 1]; };
/** Name: [what, longitude, latitude, heading in degrees counter-clockwise from east, pitch] or metres when the numbers are large. */
export const CAMERAS = {
  v1: ['Cornelia Street, tenements and old houses', -1815.7, -927.9, 25], v2: ['Washington Place, Federal rows', -73.999785, 40.731890, 147], v3: ['Bleecker Street, shops', -74.002983, 40.731315, -65], v4: ['West 10th Street, brownstones', -73.997339, 40.734138, 151],
  m1: ['Times Square, boards', -73.986906, 40.756963, -29], m2: ['Broadway at 43rd', -73.985840, 40.756944, -109], m3: ['West 45th Street', -103.4, 1789.5, 151], m4: ['West 38th Street, garment lofts', -73.989371, 40.753826, -29],
  s1: ['Seventh Avenue at 43rd, sheds and newsstand', -541.2, 1881.9, 62], s2: ['West 4th Street, trees and parked cars', -1862, -826, 205],
};
async function main() {
  const q = arg('q', 'high'), light = arg('light', 'day'), [w, h] = arg('size', '1000x600').split('x').map(Number), out = arg('out', 'shots'), only = arg('only', '').split?.(',').filter(Boolean) ?? [], names = Object.keys(CAMERAS).filter((n) => !only.length || only.includes(n)); mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: w, height: h } }), errs = []; p.setDefaultTimeout(60000);
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|swiftshader/i.test(m.text())) errs.push(m.text().slice(0, 600)); }); p.on('pageerror', (e) => errs.push('PAGE ' + e.message));
  const report = { q, light, size: [w, h], cameras: {} }; await p.goto(`http://localhost:${arg('port', 5199)}/?q=${q}&light=${light}&pace=0`); await p.waitForFunction(() => window.__app?.startWalk);
  for (const n of names) {
    const [what, a, c, deg, pitch = 0.06] = CAMERAS[n], t0 = Date.now(); await p.evaluate(async ([a, c, deg, pitch, radius]) => {
      const g = await import('/src/geo.js'), xy = Math.abs(a) < 181 && Math.abs(c) < 91 ? g.toLocal(a, c) : [a, c], app = window.__app; if (!app.walk?.active) await app.startWalk(xy); const k = app.walk, me = k.me; k.streets.setRadius(radius); await new Promise((r) => setTimeout(r, 300)); me.first = true; const go = () => { me.place(xy[0], xy[1], 0.15, (deg * Math.PI) / 180); me.pitch = pitch; }; go();
      for (let i = 0; i < 60 && (k.streets.near < 1 || k.streets.loading > 6 || k.solids?.loading > 0); i++) await new Promise((r) => setTimeout(r, 300)); go(); if (!document.getElementById('shots-css')) { const s = document.createElement('style'); s.id = 'shots-css'; s.textContent = '.wk, .wk-hud, #ui, .wk-map, .wk-keys, .wk-where { opacity: 0 !important }'; document.head.append(s); } await new Promise((r) => setTimeout(r, 2200));
    }, [a, c, deg, pitch, +arg('radius', 170)]);
    await p.screenshot({ path: join(out, `${n}-${q}-${light}.png`) }); report.cameras[n] = { what, ms: Date.now() - t0, ...(await p.evaluate(() => { const k = window.__app.walk, v = k.view; return { at: [+k.me.x.toFixed(1), +k.me.y.toFixed(1)], chunks: k.streets.chunks.size, view: v?.info?.() ?? null, solids: k.solids?.stats?.() ?? null, trees: k.trees?.count ?? null, sheds: k.sheds?.count ?? null }; })) }; console.log(n, what, `${Date.now() - t0} ms`);
  }
  if (arg('probe', false)) report.probe = await p.evaluate(async () => { // what must stay the same whatever the city looks like
    const k = window.__app.walk, s = k.streets, R = (i) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); }; let free = 0, wall = 0, road = 0; const x0 = k.me.x, y0 = k.me.y; for (let i = 0; i < 200; i++) { const x = x0 + (R(i) - 0.5) * 160, y = y0 + (R(i + 500) - 0.5) * 160; if (s.blocked(x, y)) wall++; else free++; if (s.kerb(x, y) < 0) road++; } return { free, wall, road, cars: k.traffic.cars.length, people: k.people.walkers.list.length, signals: k.props.signals };
  });
  report.errors = [...new Set(errs)].slice(0, 20); writeFileSync(join(out, `report-${q}-${light}.json`), JSON.stringify(report, null, 1)); console.log(report.errors.length ? report.errors.join('\n').slice(0, 2000) : 'no errors', report.probe ? JSON.stringify(report.probe) : ''); await b.close();
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
