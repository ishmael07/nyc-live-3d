// Subway entrances that lie in houses: finds the wall each one opens in. Runs once, after 13_entrances.py: node --max-old-space-size=3000 --import ./test/lib/hook.mjs scripts/14_portals.mjs [file to keep the places tried]
// Such a row (kind 2, exits 12) becomes [x, y, heading into the wall, kind, station, 0, width of the opening]: x, y lie on the front of the house. Rows with no wall near by keep the width 0: two posts and a sign.
// The walls, the kerbs and what stands in the way come from the page's own code, so a person who walks there finds the same.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const OUT = new URL('../public/data/stations.json', import.meta.url), keep = process.argv[2], data = JSON.parse(readFileSync(OUT)), E = data.entrances, FRAME = 0.32, GAP = 1.1, NEAR = 12, DEEP = 30, rnd = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
const rows = E.map((e, i) => [e, i]).filter(([e, i]) => e[3] % 10 === 2 && i >= +(process.env.FROM || 0) /* FROM: only the rows from there on, after build_station_look.py --add */), spots = keep && existsSync(keep) ? JSON.parse(readFileSync(keep)) : {};
const todo = rows.filter(([, i]) => !spots[i]);
for (let k = 1; k < todo.length; k++) { const [a] = todo[k - 1]; let best = k, m = 1e9; for (let j = k; j < todo.length; j++) { const d = Math.hypot(todo[j][0][0] - a[0], todo[j][0][1] - a[1]); if (d < m) { m = d; best = j; } } [todo[k], todo[best]] = [todo[best], todo[k]]; } todo.length = Math.min(todo.length, +(process.env.MOST || 1e9)); // from each to the nearest: the walls stay loaded
if (todo.length) {
  const { createTown, close, escape } = await import('../test/lib/town.mjs'), { onFlight } = await import('../src/walk/ground/pits.js'), town = createTown({ quality: 'low' }), { streets: S, solids, icons, flights } = town; S.setRadius(60); let done = 0;
  const load = async (x, y) => { for (let n = 0, t = Date.now(); n < 25;) { town.tick(x, y); if (S.known(x, y, 34) && solids.known(x, y, 34) && icons.known(x, y, 34)) n++; else if (Date.now() - t > 240000) return false; else await new Promise((r) => setTimeout(r, 4)); } return true; };
  for (const [e, i] of todo) {
    const [px, py] = e, t0 = Date.now(), ok = await load(px, py), list = [], near = flights.filter((f) => Math.hypot(f.x - px, f.y - py) < 30), min = Math.min, max = Math.max;
    if (!ok) console.log('not everything stands here', i, px, py);
    const scan = (REACH) => { const walls = [];
    // walls: [ax, ay, bx, by, nx, ny, height, cost]
    for (const c of solids.around(px, py, REACH)) {
      const F = c.fronts, B = c.walls, on = (x, y) => { for (let k = 0; k < F.length; k += 5) { const dx = F[k + 2] - F[k], dy = F[k + 3] - F[k + 1], L = Math.hypot(dx, dy) || 1, s = ((x - F[k]) * dx + (y - F[k + 1]) * dy) / L, t = ((x - F[k]) * dy - (y - F[k + 1]) * dx) / L; if (s > -0.2 && s < L + 0.2 && Math.abs(t) < 0.3) return true; } return false; };
      for (let k = 0; k < F.length; k += 5) { const dx = F[k + 2] - F[k], dy = F[k + 3] - F[k + 1], L = Math.hypot(dx, dy) || 1; walls.push([c.x + F[k], c.y + F[k + 1], c.x + F[k + 2], c.y + F[k + 3], dy / L, -dx / L, F[k + 4], 0]); }
      for (let k = 0; k < B.length; k += 5) { const tx = Math.cos(B[k + 2]), ty = Math.sin(B[k + 2]), x = B[k] + ty * 0.15, y = B[k + 1] - tx * 0.15, h = B[k + 3] / 2; if (!on(x, y)) walls.push([c.x + x - tx * h, c.y + y - ty * h, c.x + x + tx * h, c.y + y + ty * h, ty, -tx, 9, 3]); }
    }
    for (const m of icons.around(px, py, REACH)) for (let k = 0, s = m.body.seg; k < s.length; k += 4) { const dx = s[k + 2] - s[k], dy = s[k + 3] - s[k + 1], L = Math.hypot(dx, dy) || 1; for (const q of [1, -1]) walls.push([s[k], s[k + 1], s[k + 2], s[k + 3], (dy / L) * q, (-dx / L) * q, 9, 1]); }
    const wide = 2.2 + 1.4 * rnd(px, py);
    for (const [ax, ay, bx, by, nx, ny, H, cost] of walls) {
      const L = Math.hypot(bx - ax, by - ay), W = Math.floor(min(wide, L - 2 * FRAME - 0.3) * 10) / 10; if (W < 1.9 || H < 3.5) continue; const tx = (bx - ax) / L, ty = (by - ay) / L, s0 = (px - ax) * tx + (py - ay) * ty, t = Math.abs((px - ax) * ny * 0 + (px - ax) * nx + (py - ay) * ny), half = W / 2 + FRAME + 0.15; if (t > REACH) continue; let free = null;
      const tried = new Set(), at = (s) => { s = max(half, min(L - half, s)); const k = Math.round(s * 5); if (tried.has(k)) return; tried.add(k); const x = ax + tx * s, y = ay + ty * s, d = Math.hypot(x - px, y - py); if (d > REACH) return;
        for (const [u, v] of [[0.75, 0], [1.4, 0], [1.4, 0.5], [1.4, -0.5], [2, 0]]) { const X = x + nx * u + tx * v, Y = y + ny * u + ty * v, p = [X, Y]; if (S.kerb(X, Y) < 0.15 || S.blocked(X, Y) || solids.has(X, Y)) return; town.collide(p, 0.32); if (Math.hypot(p[0] - X, p[1] - Y) > 0.03) return; }
        for (const f of near) for (const v of [-1, 0, 1]) for (const u of [0.2, 1.2, 2]) if (onFlight(f, x + nx * u + tx * v * W / 2, y + ny * u + ty * v * W / 2, 0.25)) return;
        free ??= escape(town, x + nx * 1.4, y + ny * 1.4, 22).ok; if (!free) return; const k0 = S.kerb(x + nx * 0.6, y + ny * 0.6); list.push([+x.toFixed(2), +y.toFixed(2), Math.atan2(-ny, -nx), W, +(d + cost + max(0, k0 - 9) * 0.25).toFixed(2), +d.toFixed(2)]); };
      for (let o = 0; o < REACH; o += 0.5) { at(s0 + o); at(s0 - o); }
    } };
    scan(NEAR); if (!list.length && (solids.has(px, py) || S.blocked(px, py))) scan(DEEP); // deep inside a large house: the passage leads on behind the opening
    list.sort((a, b) => a[4] - b[4]); spots[i] = list.slice(0, 60); if (++done % 10 === 0 || done < 5) { console.log(done, '/', todo.length, i, list.length, list[0]?.join(' ') ?? '-', `${Date.now() - t0} ms`, Math.round(process.memoryUsage().rss / 1e6), 'MB'); if (keep) writeFileSync(keep, JSON.stringify(spots)); }
  }
  if (keep) writeFileSync(keep, JSON.stringify(spots)); await close();
}
// who lies nearest to its wall comes first; two openings keep a metre of wall between them
const put = E.filter((e, i) => i < +(process.env.FROM || 0) && e[3] % 10 === 2 && e[6]).map((e) => [e[0], e[1], e[2], e[6], 0, 0]), old = put.length; let gone = 0;
for (const [e, i] of rows.filter(([, i]) => spots[i]).sort((a, b) => (spots[a[1]][0]?.[4] ?? 99) - (spots[b[1]][0]?.[4] ?? 99))) {
  const s = spots[i].find((s) => put.every((q) => Math.hypot(q[0] - s[0], q[1] - s[1]) > (q[3] + s[3]) / 2 + 2 * FRAME + GAP)); if (!s) { gone++; e[5] = e[6] = 0; continue; }
  put.push(s); e.splice(0, 7, s[0], s[1], +((s[2] + 2 * Math.PI) % (2 * Math.PI)).toFixed(3), e[3], e[4], 0, s[3]);
}
const D = put.slice(old).map((s) => s[5]).sort((a, b) => a - b); console.log(`${put.length - old} in walls, ${gone} on posts; moved ${D[D.length >> 1]} m in the middle, ${D.at(-1)} m at most`);
if (process.env.DRY) process.exit(0); writeFileSync(OUT, JSON.stringify(data)); process.exit(0);
