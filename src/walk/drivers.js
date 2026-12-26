// What a driver in the traffic knows and does, without anything of the street itself: how hard he brakes and how soon, who is on the roadway in front of him, who waits for whom. The cars of traffic.js, the buses and the bicycles share it.
const { min, max, abs, hypot, cos, sin } = Math;
export const G = 9.81;
/** What the tyres of an ordinary car give before the wheels stand (fraction of g): from what lies on the road, 0 .. 1 each. */
export const gripOf = (W) => { const wet = W?.wet || 0, white = W?.white || 0, ice = W?.ice || 0; let mu = 0.95 - 0.27 * min(1, wet * 1.4); mu += (0.3 - mu) * min(1, white * 1.15); return mu + (0.12 - mu) * min(1, ice); };
/** Metres one needs to stand still from v, with the moment before the foot is on the brake. */
export const stopping = (v, mu, react = 0.6) => v * react + (v * v) / (2 * mu * G * 0.85);
/** The usual rule for following a car: free road, desired gap, comfortable brakes; and what the last metres ask for when that is not enough. Gives the change of speed one wants, in m/s². gap: metres to the thing ahead, lead: its speed. */
export function want(v, v0, gap, lead, pull, room, mu = 0.95) {
  const k = max(0, v) / max(0.3, v0), free = v > v0 ? max(-3, pull * (1 - k * k * k * k)) : pull * (1 - k * k * k * k), slip = min(1, mu / 0.7), wish = room + max(0, v * (1.15 + 0.7 * (1 - slip)) + (v * (v - lead)) / (5.2 * slip)), q = wish / max(0.15, gap); let a = max(-7, free - pull * q * q);
  if (v > lead) { const need = (v * v - lead * lead) / (2 * max(0.05, gap - 0.35)); if (need > 3) a = min(a, -need * 1.12); } return max(a, -mu * G);
}
/** The foot: no pedal moves in no time. a: what one wants, was: what the car does now. Away from the brake and on the gas it goes softly, onto the brake as fast as it has to. */
export const foot = (was, a, dt) => (a < was ? max(a, was - (a < -5 ? 60 : 22) * dt) : min(a, was + 9 * dt));

/** Everybody who is on the roadway right now, in one flat list: people who cross, whoever was pushed there, officers, somebody who hails a cab too far out. x, y, z, and how fast they go. */
export function createMen(most = 220) {
  const X = new Float32Array(most), Y = new Float32Array(most), Z = new Float32Array(most), U = new Float32Array(most), V = new Float32Array(most), who = new Array(most).fill(null); const api = { n: 0, X, Y, Z, U, V, who, clear() { api.n = 0; }, add(o, u, v) { const i = api.n; if (i >= most) return; api.n++; X[i] = o.x; Y[i] = o.y; Z[i] = o.z || 0; U[i] = u; V[i] = v; who[i] = o; } }; return api;
}
/** Do two boxes on the ground lie in each other? Middle, cos and sin of the heading, half length, half width. */
export function boxes(ax, ay, ac, as, al, aw, bx, by, bc, bs, bl, bw) {
  const X = bx - ax, Y = by - ay, q = abs(ac * bc + as * bs), z = abs(as * bc - ac * bs); return abs(X * ac + Y * as) < al + bl * q + bw * z && abs(Y * ac - X * as) < aw + bl * z + bw * q && abs(X * bc + Y * bs) < bl + al * q + aw * z && abs(Y * bc - X * bs) < bw + al * z + aw * q;
}
/** Those who wait for each other in a circle: from every standing car along `by`, whom it waits for. Gives the circles, each once. */
export function rings(cars, still = (c) => c.v < 0.15) {
  const out = [], mark = new Map(); let no = 0; for (const s of cars) { if (mark.has(s)) continue; no++; let c = s; while (c && still(c) && !mark.has(c)) { mark.set(c, no); c = c.by; } if (c && mark.get(c) === no && still(c)) { const L = [c]; for (let o = c.by; o !== c && L.length < 40; o = o.by) L.push(o); out.push(L); } } return out;
}
/** The rear wheels follow the front ones, so a car never turns on the spot: x, y, h change so that the front axle comes to fx, fy. b: from the middle to an axle. */
export function draw(c, fx, fy, b) { const rx = c.x - cos(c.h) * b, ry = c.y - sin(c.h) * b, dx = fx - rx, dy = fy - ry, l = hypot(dx, dy); if (l > 0.05) c.h = Math.atan2(dy, dx); c.x = fx - cos(c.h) * b; c.y = fy - sin(c.h) * b; }
