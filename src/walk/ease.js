// How much of the street is there on a computer that cannot keep up: fewer people and cars, the finest things only close by. gfx/govern.js says how far to go (0: everything, 3: the least), after drawing coarser has not been enough; nobody else sets it.
// Nothing vanishes in front of one: who is there stays until he is out of sight, there are only fewer new ones; what changes its level does so as always, only nearer.
const STEPS = [
  { crowd: 1, cars: 1, reach: 1, slow: 1 },
  { crowd: 0.75, cars: 0.66, reach: 0.82, slow: 1 },
  { crowd: 0.55, cars: 0.5, reach: 0.66, slow: 2 },
  { crowd: 0.4, cars: 0.38, reach: 0.5, slow: 2 },
];
/** crowd: people and cars: share of those that would be there; reach: of the distances up to which things are drawn finely; slow: how many times as rarely the wider shadow maps are drawn again. */
export const EASE = { step: 0, ...STEPS[0], set(n) { n = Math.max(0, Math.min(STEPS.length - 1, n | 0)); if (n !== this.step) { this.step = n; Object.assign(this, STEPS[n]); } return this; } };
export const MOST = STEPS.length - 1;
/** At the wheel an even picture counts for more than a full sidewalk: a computer that already has to do with less (n > 0) gets one step more relief while the car rolls, and for ten seconds after, so that no red light fills the street and empties it again. car: { v: m/s } or null, t: ms. */
export function createRoad() { let until = -1; return (n, car, t) => { if (!car) until = -1; else if (Math.abs(car.v) > 6) until = t + 10000; return n > 0 && t < until ? Math.min(MOST, n + 1) : n; }; }
