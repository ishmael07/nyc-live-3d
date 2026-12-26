// A thunderstorm: how the front comes up, blows and pours, when it flashes and how long the thunder takes. Numbers only; walk/weather.js shows them, play/sounds.js lets them be heard.
const { max, min, exp, log, hypot } = Math, S = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The storm h hours after its first drop (minus: before), of a rain that lasts `last` hours. front: how far the dark shelf has come up 0..1; push: how much of the gust front blows 0..1; calm: 0..1 the stillness before; pour: 0..1; anger: 0..1 how often it flashes; far: km to its heart. */
export function stormAt(h, last, o = {}) {
  o.front = S(-0.75, -0.15, h) * (1 - S(last * 0.5, last + 0.7, h)); o.calm = S(-0.6, -0.25, h) * (1 - S(-0.1, -0.04, h)); o.push = S(-0.07, -0.02, h) * (1 - 0.72 * S(0.03, 0.2, h)) * (1 - S(last * 0.6, last + 0.25, h));
  o.pour = S(0, 0.05, h) * (1 - S(last * 0.45, last, h)); o.anger = S(-0.55, 0.02, h) * (1 - S(last * 0.7, last + 0.6, h)); o.far = h < 0.08 ? 1 + 13 * S(0.08, -0.7, h) : 1 + 12 * S(last * 0.4, last + 0.7, h); return o;
}
/** The same for a storm that somebody has asked for: up within half a minute, and then cell after cell. s: seconds since. */
export function askedAt(s, o = {}) { const first = s < 330, u = first ? s : 90 + ((s - 330) % 420); if (s < 42) { stormAt(-0.75 + (s / 42) * 0.75, 1, o); return o; } const h = u - 42, ease = first ? 1 - 0.6 * S(230, 288, h) : 0.4 + 0.6 * S(48, 100, h) * (1 - S(330, 460, h)); o.front = 1; o.calm = 0; o.push = first ? 1 - (0.7 - 0.35 * ease) * S(25, 80, h) : 0.3 + 0.35 * ease; o.pour = S(0, 14, h) * ease; o.anger = 0.35 + 0.65 * ease; o.far = 1 + 6 * (1 - ease) + 3 * S(20, 0, h); return o; }
export const GAP = 3.2, MOST = 3; // seconds at least between two flashes, and strokes in one of them: never more than three pulses of light in any second (that is the limit for people whom flicker makes ill)
/**
 * The lightning. step(dt, storm, soft) → light of this moment, 0..1. api.at: { x, y: from the eye to it, m; far: m; bolt: true when one sees the channel, seed }; on(f): f({ far, x, y, wait: seconds until the thunder, bolt }) at each flash.
 * soft: no flicker at all, one slow glow behind the clouds, a third as strong.
 */
export function createLightning({ random = Math.random } = {}) {
  const heard = new Set(), P = []; let next = 4, t = 0, n = 0;
  const api = { at: { x: 0, y: 0, far: 3000, bolt: false, seed: 0 }, light: 0, get count() { return n; }, on(f) { heard.add(f); return () => heard.delete(f); }, reset() { P.length = 0; next = 4; api.light = 0; },
    /** One flash now. s: { far }, more: what is known already of { far (m), x, y, bolt, seed } */
    strike(s, soft = false, more = {}) {
      n++; const km = more.far ? more.far / 1000 : max(0.35, s.far * (0.35 + 1.3 * random())), a = random() * 6.2832; Object.assign(api.at, { far: km * 1000, x: Math.cos(a) * km * 1000, y: Math.sin(a) * km * 1000, bolt: !soft && random() < 0.42, seed: 1 + ((random() * 1e6) | 0) }, more);
      const k = min(1, (1.6 / (0.6 + km)) ** 0.8) * (api.at.bolt ? 1 : 0.7); if (soft) P.push([t, 0.35 * k, true]); else { const m = 1 + ((random() * MOST) | 0); let at = t; for (let i = 0; i < m; i++) { P.push([at, k * (i ? 0.45 + 0.55 * random() : 1), false]); at += 0.07 + 0.19 * random(); } } for (const f of heard) f({ far: api.at.far, x: api.at.x, y: api.at.y, wait: api.at.far / 343, bolt: api.at.bolt });
    },
    step(dt, s, soft = false) {
      t += dt; if (s && s.anger > 0.04) { next -= dt; if (next <= 0) { next = GAP + (4 + 22 * (1 - s.anger)) * -log(1 - 0.95 * random()); api.strike(s, soft); } } else next = max(next, 2); // one flash in 7 seconds over the heart of a strong storm, in half a minute at its edge
      let v = 0; for (let i = P.length - 1; i >= 0; i--) { const [at, k, slow] = P[i], u = t - at; if (u > 3) { P.splice(i, 1); continue; } if (u < 0) continue; v += slow ? k * S(0, 0.45, u) * exp(-max(0, u - 0.45) / 0.5) : k * (u < 0.045 ? 1 : exp(-(u - 0.045) / 0.055) * 0.85 + 0.15 * exp(-u / 0.3)); } return (api.light = min(1, v));
    } };
  return api;
}
/** The way of a bolt from the cloud to the ground: points [x, z] of its channel and of a few branches, x aside in shares of its height, z 1..0. */
export function boltOf(seed, low = false) {
  let q = seed; const R = () => (q = (q * 16807) % 2147483647) / 2147483647, out = [], grow = (x, z, z1, lean, w, deep) => { const n = Math.ceil((z - z1) * (low ? 14 : 30)) + 1, L = [[x, z]]; let v = lean; const s = (z - z1) / n; for (let i = 0; i < n; i++) { v = v * 0.55 + lean * 0.45 + (R() - 0.5) * 1.5; x += v * s; z -= s * (0.7 + 0.6 * R()); L.push([x, max(z1, z)]); if (deep < 2 && i > 1 && R() < (deep ? 0.05 : 0.13)) grow(x, z, max(0.05, z - 0.12 - 0.28 * R()), (R() < 0.5 ? -1 : 1) * (0.7 + R()), w * 0.38, deep + 1); } if (!deep) L[L.length - 1][1] = 0; out.push({ L, w }); };
  grow(0, 1, 0, (R() - 0.5) * 0.7, 1, 0); return out;
}
export const reach = (e) => hypot(e.x, e.y);
