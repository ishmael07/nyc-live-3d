// The temper of the drivers of New York: who leans on the horn, when, for how long, and what he does when somebody just stands there. No picture, no sound: it says who honks, others make it heard (play/drive.js) and jump (people/walkers.js).
const { min, max, abs } = Math;
/** 0 .. 1: how many of them bother at this hour. At four in the morning one lets the people sleep. */
export const awake = (h) => { h = ((h % 24) + 24) % 24; return h < 5 ? 0.25 : h < 7 ? 0.25 + (h - 5) * 0.375 : h < 21 ? 1 : 1 - (h - 21) * 0.25; };
/** Of his own: always the same for one car. 0: a saint, 1: a cab at noon. */
export const nerve = (c) => { const u = ((c.id || 0) * 0.618034 + (c.no || 0) * 0.0731) % 1; return min(1, u * 0.8 + (c.hire ? 0.2 : 0)); };
export const LONG = 0.75, SHORT = 0.14;
/** blow(c, seconds, who, why): it honks. Why: 'near' somebody in front of the wheels, 'feet' somebody on foot stands there, 'green' the light has long changed, 'block' somebody unloads in the lane. */
export function createTemper(blow) {
  let quiet = 0, last = null; const say = (c, s, who, why, rest) => { c.cool = rest; if (why !== 'near' && quiet > 0 && c !== last) return; quiet = why === 'near' ? 0.8 : 3.4; last = c; blow(c, s, who, why); };
  return {
    /** Once a frame, before all cars. */
    tick(dt) { if (quiet > 0) quiet -= dt; },
    /** One driver. gap, metres free before the bumper; c.by: who takes it, foot: somebody on foot or on a bicycle; need: how hard he has to brake, m/s²; green: seconds the light has been green for him. */
    feel(c, dt, { gap, foot, need, green, far }, hour) {
      if (c.cool > 0) c.cool -= dt; const o = c.by, stands = c.v < 0.25 && gap < 7 && !!o; if (!stands || (o !== c.mad && o)) { c.sat = 0; c.said = 0; c.mad = o; } if (stands) c.sat = (c.sat || 0) + dt; if (far > 90) return 0; const n = nerve(c), k = awake(hour);
      if (foot && c.v > 2.6 && need > 3.2 && gap / max(0.1, c.v) < 1.6 && !(c.cool > 0)) { say(c, need > 6 ? LONG : 0.35, o, 'near', 4.5); return 0; }
      if (!stands || n > 0.25 + 0.75 * k) return 0; const s = c.sat, lag = 1.4 - n * 0.9;
      if (foot) { if (s > 2.5 * lag + 0.6 && !c.said) { c.said = 1; say(c, SHORT, o, 'feet', 2); } else if (s > 6 * lag + 0.6 && c.said === 1) { c.said = 2; say(c, LONG, o, 'feet', 6); } else if (s > 17 && c.said === 2 && n > 0.5) { c.said = 1; c.sat = 4; } return s > 9 ? 1 : 0; } // 1: he lets it roll on by inches
      if (n < 0.4) return 0; if (o.stay > 0) { if (s > 7 + 9 * lag && !c.said) { c.said = 1; say(c, 0.4, o, 'block', 12); } } else if (green > 2 + 2.2 * lag && s > 2.5 && (o.v || 0) < 0.2 && !c.said) { c.said = 1; say(c, n > 0.8 ? 0.5 : SHORT, o, 'green', 9); } return 0;
    },
  };
}
/** What the braking for this gap asks for, m/s². */
export const needed = (v, gap, lead = 0) => (v > lead ? (v * v - lead * lead) / (2 * max(0.3, gap - 0.4)) : 0);
/** Which side is free to swerve to, by `by` metres: 1 left, -1 right, 0 none. l: where the person is to the side of the car's middle line, vl: how fast he goes to the side; room(side): is the lane beside free? He passes behind whoever crosses. */
export function around(l, vl, half, room) { const s = abs(vl) > 0.4 ? -Math.sign(vl) : l > 0 ? -1 : 1; if (abs(l) > half + 1.4) return 0; return room(s) ? s : room(-s) && abs(vl) < 0.4 ? -s : 0; }
