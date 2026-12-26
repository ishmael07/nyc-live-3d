// What the player's body does where it meets something: a shoulder that gives, a hand out before a wall, a stumble, a hand on the rail of the stairs and on a door. People stay unhurt: whoever falls gets up again.
//   me.shove(nx, ny, v, who)   he has run into a person: v closing speed, (nx, ny) from the other to him (people/index.js, bump)
//   me.wall(nx, ny, v)         he has run into something that does not give: v the speed that was lost, (nx, ny) away from it (player.js)
//   me.stumble(nx, ny, k)      something low in his way: (nx, ny) the way he fell forward, k how badly 0..1
//   me.hold(x, y, z, secs)     a hand goes to this place, z in metres over the ground as me.z is (play/rooms.js: a door)
//   me.sway [x, y]             push on the body in the world's directions, me.hand { s: 1 left | -1 right, x, y, z, k; rail: x, y, z is the middle of a rail that goes (tx, ty, tz) }: people/index.js gives both to the figure
import * as R from '../people/rig.js';
import { ARMS, OVER } from '../people/moves.js';
import { depth, local } from '../ground/pits.js';
import { buzz } from '../play/buzz.js';

const { B, N, D, blend } = R, { abs, cos, exp, hypot, max, min, sin } = Math, clamp = (x, a, b) => max(a, min(b, x)), S = 0.15;
/** Arms fly forward and out, the back bends, the head stays up: who.k how badly. */
const trip = { t: 9, k: 0 }; OVER.trip = (P) => { const t = trip.t, a = clamp(t / 0.09, 0, 1) * clamp((0.62 - t) / 0.34, 0, 1), k = a * a * (3 - 2 * a) * (0.45 + 0.55 * trip.k); blend(P, B.armL, -34, -52, -8, k); blend(P, B.foreL, 0, -42, -10, k); blend(P, B.armR, 30, -40, 8, k); blend(P, B.foreR, 0, -58, 10, k); P[B.spine * 3 + 1] += 13 * k * D; P[B.chest * 3 + 1] += 12 * k * D; P[B.neck * 3 + 1] -= 8 * k * D; P[B.head * 3 + 1] -= 9 * k * D; P[N * 3 + 2] -= 0.05 * k; P[N * 3 + 3] = P[N * 3 + 4] = 0.25; return P; }; ARMS.trip = 'trip';

export function createContact({ me, play }) {
  const v = [0, 0], sway = (me.sway = [0, 0]), uv = [0, 0], hand = { s: 1, x: 0, y: 0, z: 0, k: 0, rail: false, tx: 1, ty: 0, tz: 0 }; let want = null, left = 0, railed = 0, shoveT = 9, wallT = 9, tripT = 9, tick = 0; me.hand = null;
  /** Metres a second squared at the start, along (x, y): the body gives and comes back. */
  const push = (x, y) => { v[0] += x * 14; v[1] += y * 14; }, name = (n, at, k) => play.emit('sound', { name: n, x: at.x, y: at.y, gain: k, sure: true });
  const v2 = (x, y) => { v[0] += x; v[1] += y; };
  const side = (x, y) => (-(x - me.x) * sin(me.heading) + (y - me.y) * cos(me.heading) >= 0 ? 1 : -1);
  function put(x, y, z, secs) { if (!want || hand.k < 0.2) hand.s = side(x, y); want = { x, y, z }; left = secs; }
  me.shove = (nx, ny, close, who) => {
    if (shoveT < 0.45 || close < 0.8 || me.mode === 'down') return; shoveT = 0; const k = min(4, 1.4 * close); push(nx * k * 0.55, ny * k * 0.55); me.vx *= 0.82; me.vy *= 0.82; if (close > 1.5) { me.jolt(nx * 0.25, ny * 0.25, 0); buzz('shoulder', clamp(close / 4, 0.3, 1.2)); name('bump', me, clamp(close / 9, 0.1, 0.5)); } if (close > 4.4 && who && !who.seat) me.stumble(-nx, -ny, 0.35);
  };
  me.wall = (nx, ny, lost) => { if (wallT < 0.6 || shoveT < 0.15 || lost < 2.5 || me.mode === 'down' || me.first === undefined) return; wallT = 0; const k = clamp(lost / 5.4, 0.3, 1); push(-nx * k * 1.6, -ny * k * 1.6); me.jolt(-nx * 0.3 * k, -ny * 0.3 * k, 0); buzz('wall', k); name('bump', me, 0.25 + 0.35 * k); put(me.x - nx * 0.46 - ny * 0.16, me.y - ny * 0.46 + nx * 0.16, me.z + 1.24, 0.2 + 0.18 * k); };
  me.stumble = (nx, ny, k = 0.5) => { if (tripT < 1.4 || !me.grounded || me.mode === 'down' || play.vehicle) return false; tripT = 0; trip.t = 0; trip.k = clamp(k, 0, 1); push(nx * (1.2 + 1.6 * k), ny * (1.2 + 1.6 * k)); const c = 1 - 0.38 * clamp(k, 0, 1); me.vx *= c; me.vy *= c; me.jolt(nx * 0.18, ny * 0.18, -0.35 * k); return true; };
  me.hold = (x, y, z, secs = 0.4) => put(x, y, z, secs);
  /** A place on a rail, and which way the rail goes there: the hand lies along it. */
  const along = (x0, y0, z0, x, y, z) => { const l = hypot(x - x0, y - y0, z - z0) || 1; return { x, y, z, rail: true, tx: (x - x0) / l, ty: (y - y0) / l, tz: (z - z0) / l }; };
  /** On a step street too. */
  const G = { x: 0, y: 0, z: 0, o: 9, ux: 1, uy: 0 }; function railing() {
    const c = play.walk.levels?.climb; if (!c?.grip || me.speed < 0.35 || me.speed > 3.4 || play.vehicle || !c.grip(me.x, me.y, 0, G, hand.k > 0.1 ? railAt : 9)) { railed = max(0, railed - 1); return; } const up = me.vx * G.ux + me.vy * G.uy; if (abs(up) < 0.25) return; const s = side(G.x, G.y), o = G.o, railX = G.x, railY = G.y, railZ = G.z;
    if (!c.grip(me.x, me.y, up > 0 ? 0.24 : -0.24, G, o) || G.o !== o) return; railAt = o; hand.s = s; want = along(railX, railY, railZ, G.x, G.y, G.z); left = 0.12; railed = 1;
  }
  /** On a flight down to the subway the nearer rail is taken, by whoever goes there quietly. */
  function rail() {
    const f = play.walk.stairs?.at?.(me.x, me.y); if (!f || me.speed < 0.35 || me.speed > 3.4 || play.vehicle) return f ? void (railed = max(0, railed - 1)) : railing(); local(f, me.x, me.y, uv); const [u, w] = uv, foot = f.first + f.n * 0.27 + f.rest; if (u < f.first - 0.35 || u > foot + 0.1) return; const R0 = [f.half - 0.075, -(f.half - 0.075), ...(f.half > 1.2 ? [0] : [])]; let b = 9, r = 0; for (const q of R0) { const d = abs(q - w) - (hand.k > 0.1 && abs(q - railAt) < 0.05 ? 0.12 : 0); if (d < b) { b = d; r = q; } } if (abs(r - w) > 0.72) return; railAt = r;
    const down = (me.vx * f.c + me.vy * f.s) > 0 ? 1 : -1, U = u + down * 0.24, X = f.x + U * f.c - r * f.s, Y = f.y + U * f.s + r * f.c; hand.s = side(f.x + u * f.c - r * f.s, f.y + u * f.s + r * f.c); want = along(f.x + u * f.c - r * f.s, f.y + u * f.s + r * f.c, -depth(f, u), X, Y, -depth(f, U)); want.z += S + 0.9; left = 0.12; railed = 1;
  } let railAt = 9;
  return {
    get hand() { return hand; }, get want() { return want; }, trip,
    /** He went over a kerb while running: once in a while a toe catches it. */
    update(dt) { if (!(dt > 0)) return;
      shoveT += dt; wallT += dt; tripT += dt; trip.t += dt; if (tripT < 0.62 && !me.act) me.act = 'trip'; else if (me.act === 'trip' && tripT >= 0.62) me.act = null; if (++tick % 2 === 0 || railed) rail();
      if (!play.vehicle && !me.seat) for (const c of play.walk.traffic?.near || []) { const v = abs(c.v || 0); if (v < 7 || !(c.l > 6 || c.len > 6)) continue; const C = cos(c.h), D = sin(c.h), dx = me.x - c.x, dy = me.y - c.y, u = dx * C + dy * D, w = -dx * D + dy * C, gap = abs(w) - (c.w || 2.5) / 2; if (abs(u) > (c.l || c.len) / 2 + 1 || gap < 0 || gap > 2.2) continue; const a = 196 * min(0.6, 0.05 * (v - 7)) * (1 - gap / 2.2) * (w < 0 ? -1 : 1) * dt; v2(-D * a, C * a); } // the air a bus or a lorry pushes aside
      for (let h = min(dt, 0.1); h > 1e-6; h -= 1 / 120) { const q = min(h, 1 / 120); for (const i of [0, 1]) { v[i] += (-196 * sway[i] - 15.4 * v[i]) * q; sway[i] = clamp(sway[i] + v[i] * q, -4, 4); } } if (abs(sway[0]) + abs(sway[1]) < 1e-3 && abs(v[0]) + abs(v[1]) < 1e-2) sway[0] = sway[1] = v[0] = v[1] = 0;
      left -= dt; const on = want && left > 0 && !me.seat && me.mode !== 'down'; if (on) { const k = hand.k < 0.03 ? 1 : 1 - exp(-dt * 16); hand.x += (want.x - hand.x) * k; hand.y += (want.y - hand.y) * k; hand.z += (want.z - hand.z) * k; if ((hand.rail = !!want.rail)) { hand.tx += (want.tx - hand.tx) * k; hand.ty += (want.ty - hand.ty) * k; hand.tz += (want.tz - hand.tz) * k; } } hand.k += ((on ? 1 : 0) - hand.k) * (1 - exp(-dt * (on ? 15 : 7))); if (!on && hand.k < 0.02) { hand.k = 0; want = null; } me.hand = hand.k > 0 ? hand : null;
    },
    reset() { sway[0] = sway[1] = v[0] = v[1] = 0; hand.k = 0; me.hand = want = null; left = 0; trip.t = tripT = 9; if (me.act === 'trip') me.act = null; },
  };
}
