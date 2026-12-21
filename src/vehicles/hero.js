// Ready-to-draw close-up models: { geo:[solid, glass], mat:[solid, glass], tris }
import { classUniforms } from './material.js';
import { heroUniforms, heroMaterial } from './hero-material.js';
import { buildHeroCar } from './hero-trains.js';
import { buildHeroBus } from './hero-buses.js';
import { trainLook } from './trains.js';
import { busLook, articJoint } from './buses.js';

export const HERO_ATTR = ['iA', 'iB', 'iC', 'iD', 'iE'];
const pack = (m, base, lite) => { const u = heroUniforms(base, m.info); return { geo: [m.solid.geometry(), m.glass.geometry()], mat: [heroMaterial(u, false, lite), heroMaterial(u, true, lite)], tris: m.tris }; };
export const heroTrain = (shared, cls, cab, lite) => pack(buildHeroCar(cls, cab), classUniforms(shared, trainLook(cls)), lite);
export const heroBus = (shared, id, part, lite) => pack(buildHeroBus(id, part), classUniforms(shared, { ...busLook(id), xoff: part === 'rear' ? articJoint(id) : 0 }), lite);
// keeps wheel angle and distance travelled per vehicle; speed in m/s, or measured from the position when it is missing
export class Motion {
  constructor() { this.m = new Map(); this.f = 0; }
  begin(dt) { this.dt = Math.min(0.25, dt || 0); this.f++; if (this.f % 600 === 0) for (const [k, v] of this.m) if (v.f < this.f - 300) this.m.delete(k); }
  get(id, speed, x, y, c, s, scale) {
    let q = this.m.get(id); if (!q) this.m.set(id, (q = { d: 0, x, y, f: 0, v: 0 }));
    if (q.f !== this.f) { const fresh = q.f === this.f - 1, mv = ((x - q.x) * c + (y - q.y) * s) / scale; if (typeof speed === 'number') q.d += speed * this.dt; else if (fresh && Math.abs(mv) < 12) q.d += mv; q.x = x; q.y = y; q.f = this.f; if (Math.abs(q.d) > 5000) q.d %= 2 * Math.PI * 0.43 * 12 * 60; }
    return q.d;
  }
}
