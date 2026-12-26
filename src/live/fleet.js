// The trains by number. The feed gives a train a new number when it changes over between live and timetable, or in the middle of a run; whoever follows it or sits in it knows the old one, so the old one still leads to it.
export class Fleet extends Map {
  constructor() { super(); this.also = new Map(); }
  find(id) { let n = 0; while (!super.has(id) && this.also.has(id) && n++ < 9) id = this.also.get(id); return id; }
  get(id) { return super.get(this.find(id)); }
  has(id) { return super.has(this.find(id)); }
  rename(t, id) { this.delete(t.id); if (this.also.size > 4000) this.also.clear(); this.also.delete(id); this.also.set(t.id, id); t.id = id; this.set(id, t); }
}
const plain = (r) => String(r).replace(/X$/, '');
/** Which of the lost trains is the one that has just turned up under a new number? By line, direction and place: metres along the way, 400 at the most. near(t): where it would be, [x, y, z]. */
export function sameTrain(u, at, lost, reach = 400) { let best = null, bd = reach; for (const t of lost) { if (t.dir !== u.dir || plain(t.route) !== plain(u.route) || !t.pos) continue; const d = Math.hypot(t.pos[0] - at[0], t.pos[1] - at[1]); if (d < bd) { bd = d; best = t; } } return best; }
/** The lines whose feed is one file: gtfs-ace → A C E. */
export const linesOf = (g) => ({ gtfs: ['1', '2', '3', '4', '5', '5X', '6', '6X', '7', '7X', 'GS', 'S'], 'gtfs-ace': ['A', 'C', 'E', 'H', 'FS'], 'gtfs-si': ['SI', 'SIR'], 'gtfs-bdfm': ['B', 'D', 'F', 'FX', 'M'] }[g] || g.slice(5).toUpperCase().split(''));
