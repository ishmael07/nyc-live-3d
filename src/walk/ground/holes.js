// Where there is no ground to lie or to grow on: the openings of the subway's stairs. For grass, leaves and whatever else is strewn about by chance (streets.worker.js keeps its own things out of them itself).
import { onFlight } from './pits.js';
let from = null, lx = 1e9, ly = 0, near = [];
/** Is the ground open at (x, y)? room: metres kept clear round the stone. Asked for places near each other, one after the other: the flights around are looked up once for every thirty metres. */
export function openAt(streets, x, y, room = 0.1) {
  const F = streets.flights; if (!F?.length) return false; if (F !== from || Math.abs(x - lx) > 30 || Math.abs(y - ly) > 30) { from = F; lx = x; ly = y; near = F.filter((f) => Math.abs(f.x - x) < 45 && Math.abs(f.y - y) < 45); }
  for (const f of near) if (onFlight(f, x, y, room)) return true; return false;
}
