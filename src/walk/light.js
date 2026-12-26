// The light of the moment on foot: follows the clock of daytime.js, asks gfx/atmo.js for the sky, and hands sun, moon, sky, haze, lamps and windows to everybody. Nothing here moves in steps one could see:
// the direction and strength of the sun follow every picture, the sky is worked out anew whenever it has changed by a hundredth, and the light between the houses, which takes a worker a moment, is held at the right strength until the next answer.
import * as THREE from 'three';
import { W } from './shade.js';
import { env as shared, heavensAt } from '../env.js';
import { skyOf, moonLux, sunBeam, unitOf } from './gfx/atmo.js';
import { lift } from './gfx/heavens.js';
import { lookUp } from './lamps.js';
import { daytime } from './daytime.js';
import { toLocal } from '../geo.js';

const RAD = Math.PI / 180, { max, min, cos, sin, abs, exp, sqrt, round, atan2, hypot, PI } = Math, step = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, lum = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
const MID = toLocal(-73.9835, 40.7562), OUT = 26; // Midtown, the brightest place of the region; seconds between two skies while nothing moves
const dice = (n) => { const h = Math.imul(n ^ 0x5bd1e995, 2654435761) >>> 0; return ((h ^ (h >>> 13)) % 9973) / 9973; };
/** The air of the moment. clear: how many times farther one sees than on an average day (a wet July afternoon .55, a winter day after rain 1.7) | mist: 0..1, a thin layer over water, lawns and streets on calm mornings, thickest at sunrise and burnt off two hours later | dust: what shines gold against a low sun. */
export function airFor(t, alt, az, w, o = {}) {
  const day = Math.floor((t - 9 * 3600000) / 86400000), summer = 0.5 + 0.5 * cos(((day - 196.5) / 365.25) * 2 * PI), r = dice(day), damp = w.damp === undefined ? min(1, 0.25 + 0.5 * summer + 0.35 * (r - 0.4)) : max(0, min(1.15, 0.12 + 0.034 * max(0, (w.temp ?? 10) - 2) * w.damp ** 0.6 + 0.6 * (w.damp - 0.6) + 0.45 * (w.haze || 0))), east = step(-0.1, 0.25, cos(az)), wet = (w.wet || 0) * (1 - (w.rain || 0)) * (1 - (w.white || 0)); // the day begins at four in the morning
  o.clear = (1.45 - 0.9 * damp) * (1 + 0.25 * step(0, 0.6, wet)) * (1 - 0.18 * step(20, 2, alt)); o.mist = east * step(-11, -1, alt) * step(13, 3, alt) * step(0.42, 0.75, dice(day * 7 + 3) + 0.25 * damp) * (1 - (w.rain || 0)) * (1 - (w.snow || 0)) * (1 - 0.6 * step(0.5, 0.95, w.cloud || 0)); o.dust = (0.65 + 0.9 * damp) * (1 - 0.6 * step(0, 0.6, wet)); return o;
}
/**
 * env: as in env.js; weather: { cloud, white }; sky: walk/sky.js; open(up, down): takes the light of the open sky and of the ground.
 * L (the light the renderer keeps): s: what skyOf() gave last, open: the opening for a sunny street, key: changes with the light, high: the sun (or the moon) as the clouds see it, also below the horizon.
 */
export function createLight({ env = shared, weather, sky, open, canyon = null, L = {} }) {
  const s = env.sunDir, o = { az: 0, moon: { alt: 0, az: 0, lux: 0 }, town: { az: 0, k: 0 }, white: 0 }, at = { alt: 99, az: 9, cloud: -1, white: -1, t: 0, tz: 9 }, beam = [0, 0, 0], top = [0, 0, 0], full = [0, 0, 0], eye = { x: 0, y: 0 }, G = [0, 0, 0]; let pinned = false, lastT = -1, age = 0, version = -1, asked = 1, solved = 1, keyOf = '', moonE = 0, share = 1, change = 1;
  L.s ||= null; L.high ||= new THREE.Vector3(0, 0, 1); L.key ||= '';
  /** Direction and strength of the light that throws shadows, and what else follows every picture. */
  function follow() {
    const alt = env.altDeg, m = env.moon, el = alt + lift(alt), ml = m.alt / RAD, day = alt > -1.6;
    if (day) { const a = max(el, 2.2) * RAD; s.set(cos(env.az) * cos(a), sin(env.az) * cos(a), sin(a)); } else if (ml > 1) { const a = max(m.alt, 5 * RAD); s.set(cos(m.az) * cos(a), sin(m.az) * cos(a), sin(a)); } else s.set(cos(env.az) * 0.64, sin(env.az) * 0.64, 0.77); // the change from one to the other happens while neither gives any light
    if (alt > -5) { const b = alt * RAD; L.high.set(cos(env.az) * cos(b), sin(env.az) * cos(b), sin(b)); } else L.high.copy(s);
    sunBeam(alt, beam); let more = 1; if (day && alt < 3) { sunBeam(alt + 0.5, top); for (let i = 0; i < 3; i++) beam[i] = max(beam[i], top[i] / 6); more = 1 + (min(6, top[0] / max(beam[0], 1e-6)) - 1) * step(2.9, 1.5, alt); } /* the tops of the towers see it half a degree higher */ sky.dusk?.(day && alt < 3.2 ? el : null, more); const S = L.s, c = weather.cloud, u = sky.U; if (S) { for (let i = 0; i < 3; i++) full[i] = day ? beam[i] * share : S.sun[i]; W.uSunE.value.fromArray(full); env.sunColor.setRGB(...full); }
    env.glow = S ? S.glow : env.glow; env.lamps = S ? S.lamps : env.lamps; airFor(env.t || daytime.t, alt, env.az, weather, env.air ||= {}); env.cloud = weather.cloud; env.pace = daytime.mode === 'cycle' && !pinned ? 30 : 1; lookUp(env); sky.place?.(env, beam, unitOf(alt), moonE);
    { const k = max(0, min(1, (c - 0.55) / 0.4)); W.uVeil.value = 0.85 * k * k * (3 - 2 * k); } W.uSunV.value.copy(s); if (canyon && S) { const now = lum(S.E) + lum(full) * s.z; if (canyon.at.key !== keyOf) { keyOf = canyon.at.key; asked = now; } if (canyon.at.version !== version) { version = canyon.at.version; solved = asked; } if (version > 0) W.uVolC.value.w = max(0.6, min(1.6, now / max(solved, 1e-4))) * (1 + (weather.flash || 0) * (1 + 9 * env.night)); /* lightning lights the clouds, and they the streets */ }
  }
  /** The sky of now: two to four milliseconds. */
  function look() {
    const alt = env.altDeg, m = env.moon, c = weather.cloud; o.az = env.az; o.moon.alt = m.alt / RAD; o.moon.az = m.az; o.moon.lux = m.alt > 0 ? moonLux(o.moon.alt, m.k) : 0; const dx = MID[0] - eye.x, dy = MID[1] - eye.y, d = hypot(dx, dy); o.town.az = atan2(dy, dx); o.town.k = 1.5 * step(600, 3500, d) * exp(-d / 16000); o.white = weather.white;
    const T = (L.s = skyOf(alt, c, o)), up = max(0, s.z); moonE = T.moon; share = T.share; Object.assign(at, { alt, az: env.az, cloud: c, white: weather.white, t: env.t, tz: o.town.az }); sky.set(T, c, up, weather.white); for (let i = 0; i < 3; i++) G[i] = [0.17, 0.165, 0.16][i] * (T.sun[i] * up + T.E[i]); open(T.E, G);
    L.open = 6 / max(0.12, T.sun[1] * (0.5 * up + 0.3 * sqrt(1 - up * up) * min(1, max(0, alt / 6))) + T.E[1]); // the opening that shows sunny concrete at three quarters of white
    const n = T.w, row = (T.h / 2 + 5) * n * 4; let r = 0, g = 0, b = 0; for (let i = 0; i < n; i += 4) { const q = row + i * 4; r += min(T.data[q], 2); g += min(T.data[q + 1], 2); b += min(T.data[q + 2], 2); } const k = 4 / n; env.fogColor.setRGB(r * k, g * k, b * k);
    env.sunIntensity = 1; env.skyColor.setRGB(T.E[0] * 0.65, T.E[1] * 0.65, T.E[2] * 0.65); env.groundColor.setRGB(G[0] * 0.8, G[1] * 0.8, G[2] * 0.8); env.ambientIntensity = 1; age = 0;
  }
  const keyed = () => { const a = env.altDeg, fast = daytime.mode === 'cycle' && !pinned, q = a < -9.5 ? 2 : fast ? (a > 6 ? 0.5 : 0.2) : 0.1; L.key = `${(round(a / q) * q).toFixed(1)}|${(round(weather.cloud * 25) / 25).toFixed(2)}|${a < -9.5 && moonE > 0.02 ? 'm' : ''}`; };
  return Object.assign(L, {
    /** Somebody chose another hour, or the light is needed at once. */
    now() { pinned = abs(env.t - daytime.t) > 120000 && env.t > 0; if (!pinned) heavensAt(new Date(daytime.t)); lastT = env.t; follow(); look(); follow(); keyed(); return L.key; }, // pinned: a part of the game holds the light at an hour of its own (env.js: updateEnv)
    /** Once per picture on the street. */
    step(dt, x = 0, y = 0) {
      eye.x = x; eye.y = y; age += dt; const t = pinned ? env.t : daytime.t; if (abs(t - lastT) > 300) { lastT = t; heavensAt(new Date(t)); }
      const e = -15, a = max(env.altDeg, e), turn = abs(env.az - at.az), low = a < 8 ? 0.02 : 0.05; change = abs(a - max(at.alt, e)) / low + (turn > PI ? 0 : turn / 0.012) + abs(weather.cloud - at.cloud) / 0.01 + abs(weather.white - at.white) / 0.04 + (env.altDeg < e ? abs(env.t - at.t) / 180000 : 0);
      if (!L.s || (change > 1 && age > 0.2) || age > OUT) look(); follow(); keyed(); return L.key;
    },
    get pinned() { return pinned; },
  });
}
