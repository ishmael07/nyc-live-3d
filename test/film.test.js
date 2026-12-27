// The film as numbers: three small pictures of the light before the film (a street in the shade at noon, against a low sun, a side street by night) are developed with the very table, eye and evening-out the card uses.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sharpOf } from '../src/walk/play/folk/lens.js';
import { LUT, SHAPE, REACH, shaped, light, curve, printOf, develop, fill, eyeOf, createFilm, EVEN, EYE, LAST } from '../src/walk/gfx/film.js';

const SHOTS = JSON.parse(readFileSync(new URL('./fixtures/film.json', import.meta.url))), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lg = (r, g, b) => clamp(Math.log2(0.25 * r + 0.6 * g + 0.15 * b + 1e-5), -12, 8);
// the two formulas of the shaders, read from their own text, so that the test cannot go its own way
const body = /float ev\(float m\)\{ (.*?) \}/.exec(LAST)[1].replace(/float /g, 'let ').replace(/sqrt/g, 'Math.sqrt').replace(/uV\.([xyzw])/g, (_, c) => `V[${'xyzw'.indexOf(c)}]`), ev = new Function('m', 'V', body), tone = new Function('m', `return ${/b\+=k\[n\]\/(\(1\.\+exp\(.*?\)\)\));/.exec(EYE)[1].replace('exp', 'Math.exp').replace(/^/, '1/').replace(/\)\)\)$/, ')))')};`);
const load = (s) => { const q = new Uint16Array(Uint8Array.from(Buffer.from(s.data, 'base64')).buffer), c = new Float32Array(q.length); for (let i = 0; i < q.length; i += 3) { const v = [0, 1, 2].map((k) => (q[i + k] / 65535) ** 2), m = Math.max(1 - Math.max(...v), 0.004); for (let k = 0; k < 3; k++) c[i + k] = v[k] / m; } return c; };
/** Brightness of the surroundings, following edges: EVEN and SOFT on these few pixels. */
function around(I, w, h, r = 4) {
  const blur = (F) => { const o = new Float32Array(F.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = i * i + j * j; if (d > r * r) continue; const k = Math.exp((-1.6 * d) / (r * r)), p = clamp(y + j, 0, h - 1) * w + clamp(x + i, 0, w - 1); s += F[p] * k; n += k; } o[y * w + x] = s / n; } return o; };
  const m = blur(I), v = blur(I.map((l) => l * l)), a = m.map((q, i) => { const u = Math.max(0, v[i] - q * q); return u / (u + 0.45); }), b = m.map((q, i) => (1 - a[i]) * q), A = blur(a), B = blur(b); return I.map((l, i) => A[i] * l + B[i]);
}
/** The opening the eye finds: EYE on 96 spots. */
function opening(I, w, h, aim) {
  const v = [], k = []; for (let j = 0; j < 8; j++) for (let i = 0; i < 12; i++) { let s = 0, n = 0; for (let y = ((j * h) / 8) | 0; y < ((j + 1) * h) / 8; y++) for (let x = ((i * w) / 12) | 0; x < ((i + 1) * w) / 12; x++) { s += 2 ** I[y * w + x]; n++; } v.push(Math.log2(s / n)); const t = clamp((Math.hypot(((i + 0.5) / 12 - 0.5) * 0.95, (1 - (j + 0.5) / 8 - 0.42) * 1.15) - 0.12) / 0.5, 0, 1); k.push(1 - 0.72 * t * t * (3 - 2 * t)); }
  let lo = Math.log2(aim.lo), hi = Math.log2(aim.hi); const all = k.reduce((a, b) => a + b); for (let g = 0; g < 9; g++) { const e = (lo + hi) / 2; let s = 0; for (let n = 0; n < 96; n++) { let m = v[n] + e + 2.474; m += ev(m, aim.V); s += k[n] * tone(m); } if (s / all < aim.goal) lo = e; else hi = e; } const at = Math.log2(aim.open); return 2 ** clamp(((lo + hi) / 2) * (1 - aim.say) + at * aim.say, at - aim.room, at + 9);
}
function picture(s, gain = 1) {
  const c = load(s), n = s.w * s.h, aim = eyeOf(s), p = printOf({ night: aim.dusk, golden: s.golden, cloud: 0.22 }), f = curve(p.a, p.d, p.mid, p.top), I = new Float32Array(n), out = new Float32Array(n * 3), o = []; for (let i = 0; i < c.length; i++) c[i] *= gain; for (let i = 0; i < n; i++) I[i] = lg(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]);
  const B = around(I, s.w, s.h), ex = opening(I, s.w, s.h, aim); for (let i = 0; i < n; i++) { const g = ex * 2 ** (ev(B[i] + Math.log2(ex) + 2.474, aim.V) + aim.V[2] * clamp(I[i] - B[i], -2, 2)); develop(c[i * 3] * g * s.wb[0], c[i * 3 + 1] * g * s.wb[1], c[i * 3 + 2] * g * s.wb[2], p, f, o); out.set(o, i * 3); }
  let mean = 0, sat = 0, dark = 0, burnt = 0; const L = []; for (let i = 0; i < n; i++) { const r = out[i * 3], g = out[i * 3 + 1], b = out[i * 3 + 2], hi = Math.max(r, g, b), l = 0.2126 * r + 0.7152 * g + 0.0722 * b; mean += (r + g + b) / 3 / n; sat += hi > 0.02 ? (hi - Math.min(r, g, b)) / hi / n : 0; dark += l < 0.05 ? 100 / n : 0; burnt += Math.min(r, g, b) > 0.985 ? 100 / n : 0; L.push(l); } L.sort((a, b) => a - b); return { ex, mean, sat, dark, burnt, p5: L[(n * 0.05) | 0], p50: L[n >> 1], p95: L[(n * 0.95) | 0], out };
}

test('a street in the shade at noon: as bright and as lively as a photo, nothing burnt', () => {
  const q = picture(SHOTS.shade); assert.ok(q.mean > 0.36 && q.mean < 0.5, `mean ${q.mean.toFixed(3)}`); assert.ok(q.sat > 0.16 && q.sat < 0.34, `saturation ${q.sat.toFixed(3)}`); assert.ok(q.burnt < 2, `white ${q.burnt.toFixed(1)} %`); assert.ok(q.dark < 6, `black ${q.dark.toFixed(1)} %`); assert.ok(q.p95 - q.p5 > 0.55, `from ${q.p5.toFixed(2)} to ${q.p95.toFixed(2)}`);
});
test('against a low sun the ground keeps its drawing and the sky does not burn out', () => {
  const q = picture(SHOTS.against); assert.ok(q.mean > 0.38 && q.mean < 0.52, `mean ${q.mean.toFixed(3)}`); assert.ok(q.burnt < 2, `white ${q.burnt.toFixed(1)} %`); assert.ok(q.dark < 8, `black ${q.dark.toFixed(1)} %`); assert.ok(q.sat > 0.16 && q.sat < 0.36, `saturation ${q.sat.toFixed(3)}`); assert.ok(q.p95 > 0.7 && q.p5 < 0.2, `from ${q.p5.toFixed(2)} to ${q.p95.toFixed(2)}`);
});
test('a side street by night is dark, with lights in it', () => {
  const q = picture(SHOTS.night); assert.ok(q.mean > 0.14 && q.mean < 0.26, `mean ${q.mean.toFixed(3)}`); assert.ok(q.dark > 3 && q.dark < 35, `black ${q.dark.toFixed(1)} %`); assert.ok(q.p95 > 0.42, `lights ${q.p95.toFixed(2)}`); assert.ok(q.burnt < 2);
});
test('the eye finds the same picture when all the light is half or double, within its limits', () => {
  const a = picture(SHOTS.shade), b = picture(SHOTS.shade, 0.5), c = picture(SHOTS.shade, 2); assert.ok(b.ex > a.ex * 1.6 && c.ex < a.ex / 1.6); assert.ok(Math.abs(b.mean - a.mean) < 0.03 && Math.abs(c.mean - a.mean) < 0.03, `${b.mean.toFixed(3)} ${a.mean.toFixed(3)} ${c.mean.toFixed(3)}`); const n = picture(SHOTS.night, 0.02); assert.ok(n.mean < 0.12, `where there is hardly any light it stays dark: ${n.mean.toFixed(3)}`);
});
test('the print: never darker for more light, black stays black, grey stays grey, strong light turns white without a detour over yellow', () => {
  const o = [0, 0, 0]; for (const s of [{}, { golden: 1 }, { cloud: 1 }, { night: 1 }, { inside: 1 }, { night: 0.5, golden: 0.6 }]) {
    const p = printOf(s), f = curve(p.a, p.d, p.mid, p.top), g = (r, y, b) => develop(r, y, b, p, f, o).slice(), hot = (r, y, b) => { let last = -1; for (let i = 0; i < 120; i++) { const k = 0.0005 * 1.1 ** i, q = g(r * k, y * k, b * k), l = 0.2126 * q[0] + 0.7152 * q[1] + 0.0722 * q[2]; assert.ok(l >= last - 0.002, `${JSON.stringify(s)} ${k}`); assert.ok(q.every((v) => v >= 0 && v <= 1)); last = l; } assert.ok(last > 0.93, `${JSON.stringify(s)} ${r} ${y} ${b}: ${last}`); return g(r * 40, y * 40, b * 40); };
    hot(1, 1, 1); hot(1, 0.7, 0.3); hot(0.7, 1, 1.6); const red = hot(1, 0.2, 0.1); assert.ok(red[1] > 0.7 && red[2] > 0.6, 'a red light burns to white'); assert.ok(Math.max(...g(0, 0, 0)) < 0.03); const m = g(0.18, 0.18, 0.18); assert.ok(m[1] > 0.42 && m[1] < 0.5, `middle grey ${m[1]}`); assert.ok(Math.max(...m) - Math.min(...m) < 0.02);
    const road = g(0.045, 0.05, 0.067); assert.ok((road[2] / 1) - road[1] < 0.085 && road[2] > road[1], `asphalt in the shade is grey with a breath of blue: ${road.map((v) => (v * 255).toFixed(0))}`); const brick = g(0.16, 0.085, 0.065), was = (0.16 - 0.065) / 0.16; assert.ok((brick[0] - brick[2]) / brick[0] > was * 0.62, `brick is alive ${brick.map((v) => (v * 255).toFixed(0))}`);
  }
});
test('the blue of a clear sky has the hue it has on photos, not a violet one; asphalt, brick, skin and blue paint keep theirs', () => {
  const o = [0, 0, 0], hue = ([r, g, b]) => { const hi = Math.max(r, g, b), d = hi - Math.min(r, g, b); return hi === b ? 240 + (60 * (r - g)) / d : hi === g ? 120 + (60 * (b - r)) / d : (60 * (g - b)) / d; }, sat = (c) => 1 - Math.min(...c) / Math.max(...c);
  for (const s of [{}, { cloud: 0.4 }, { golden: 0.8 }]) { const p = printOf(s), f = curve(p.a, p.d, p.mid, p.top), g = (...c) => develop(...c, p, f, o).slice();
    for (const [r, b] of [[0.87, 1.12], [0.84, 1.25], [0.78, 1.4], [0.7, 1.7]]) for (const k of [0.3, 0.6, 1]) { const q = g(r * k, k, b * k), h = hue(q); assert.ok(h > 199 && h < 217, `sky ${r} ${b} at ${k}: hue ${h.toFixed(0)}, ${q.map((v) => (v * 255).toFixed(0))}`); if (b === 1.4 && k < 0.5) assert.ok(sat(q) > 0.27 && sat(q) < 0.6, `sky as blue as on photos: ${sat(q).toFixed(2)}`); }
    const paint = hue(g(0.02, 0.05, 0.4)); assert.ok(paint > 214 && paint < 236, `a blue car stays blue: ${paint.toFixed(0)}`); const skin = hue(g(0.3, 0.17, 0.11)); assert.ok(skin > 8 && skin < 32, `skin ${skin.toFixed(0)}`); }
});
test('jeans in the shade are a muted blue, grass under a lamp is no neon, a bright red screen is red and not pink', () => {
  const o = [0, 0, 0], sat = (c) => 1 - Math.min(...c) / Math.max(...c), film = (s) => { const p = printOf(s), f = curve(p.a, p.d, p.mid, p.top); return (k, ...c) => develop(...c.map((v) => v * k), p, f, o).slice(); }, day = film({}), night = film({ night: 1 });
  for (const c of [[0.0252, 0.0437, 0.0844], [0.0185, 0.0343, 0.0685]]) for (const k of [1, 2, 3]) { const q = day(k, c[0] * 0.85, c[1], c[2] * 1.25); assert.ok(sat(q) < 0.7 && q[0] > 0.06, `jeans ${q.map((v) => (v * 255).toFixed(0))}`); }
  for (const k of [0.1, 0.2, 0.4]) { const q = night(k, 0.6, 0.8, 0.25); assert.ok(sat(q) < 0.68 && q[1] > q[2], `grass ${q.map((v) => (v * 255).toFixed(0))}`); }
  for (const k of [1, 1.5, 2]) { const q = night(k, 1, 0.03, 0.02); assert.ok(q[0] > 0.85 && Math.max(q[1], q[2]) < 0.4, `red ${q.map((v) => (v * 255).toFixed(0))}`); }
});
test('every hour has a look of its own, and nobody notices a filter: shade a little deeper and cooler, lights warmer; white, middle grey and skin stay', () => {
  const o = [0, 0, 0], lab = (c) => { const [r, g, b] = c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)), l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; }, seen = {};
  for (const [name, s, least, most] of [['noon', {}, 1, 2.4], ['low sun', { golden: 1 }, 2, 4], ['cloud', { cloud: 1 }, 0.6, 1.8], ['night', { night: 1 }, 1.6, 3.4]]) {
    const p = printOf(s), f = curve(p.a, p.d, p.mid, p.top), g = (...c) => develop(...c, p, f, o).slice(), k = (v) => lab(g(v, v, v)), split = (k(0.5)[2] - k(0.04)[2]) * 100; assert.ok(split > least && split < most, `${name}: lights are warmer than shade by ${split.toFixed(2)}`); seen[name] = split;
    const white = g(8, 8, 8); assert.ok(Math.max(...white) - Math.min(...white) < 0.012, `${name}: white is white`); const deep = g(0.003, 0.003, 0.003)[1] * 255; assert.ok(deep > 4 && deep < 10, `${name}: the darkest is ${deep.toFixed(1)}, not a hole`); for (const v of [0.02, 0.05, 0.1]) assert.ok(Math.hypot(k(v)[1], k(v)[2]) < 0.02, `${name}: grey in the shade is still grey`);
    for (const c of [[0.3, 0.17, 0.11], [0.15, 0.08, 0.052]]) { const q = lab(g(...c)), r = lab(develop(...c, { ...p, sha: 0, shb: 0, lia: 0, lib: 0, deep: 0 }, f, o)), turn = Math.abs(Math.atan2(q[2], q[1]) - Math.atan2(r[2], r[1])) * 57.3; assert.ok(turn < 4, `${name}: skin turned by ${turn.toFixed(1)} degrees`); }
    const sat = (c) => 1 - Math.min(...c) / Math.max(...c), brick = g(0.16, 0.085, 0.065); assert.ok(sat(brick) > 0.4 && sat(brick) < 0.6, `${name}: brick ${sat(brick).toFixed(2)}`);
  } assert.ok(seen['low sun'] > seen.noon + 0.5 && seen.night > seen.cloud + 0.8, JSON.stringify(seen));
});
test('snow by day is white, not grey, where the sky is open; in a narrow street the fronts do not burn', () => {
  const o = [0, 0, 0], bare = eyeOf({}).goal, park = eyeOf({ white: 1, sky: 1 }).goal, street = eyeOf({ white: 1, sky: 0.45 }).goal; assert.ok(park - bare > 0.18 && park - bare < 0.26 && street - bare < 0.04, `${bare} ${park} ${street}`); assert.equal(eyeOf({ sky: 1 }).goal, bare, 'without snow nothing changes'); assert.ok(eyeOf({ white: 1, sky: 1, night: 1 }).goal < 0.25, 'nor at night');
  const p = printOf({ cloud: 0.95, white: 1 }), f = curve(p.a, p.d, p.mid, p.top), g = (v) => develop(v, v, v, p, f, o)[1] * 255; assert.ok(g(1) > 220 && g(1) < 236, `snow ${g(1).toFixed(0)}`); assert.ok(g(0.07) < 62 && g(0.18) > 108, `a dark coat before it ${g(0.07).toFixed(0)}`); assert.ok(g(1.6) > 233 && g(1.6) < 248, `the sky over it ${g(1.6).toFixed(0)}`);
});
test('at dusk the lamps already burn while the sky says it is dark: the eye may close as far as their light asks for', () => {
  let last = 1; for (const night of [0, 0.1, 0.3, 0.5, 0.7, 0.82, 0.95, 1]) { const a = eyeOf({ night, open: night ? 6 / Math.max(0.12, 0.6 * (1 - night) ** 3) : 3 }), low = a.open / 2 ** a.room; assert.ok(a.goal <= last + 1e-9, `never brighter for less light: ${night}`); last = a.goal; if (night > 0.6) assert.ok(low < 2.2, `at ${night} the eye cannot close below ${low.toFixed(2)}`); assert.ok(a.hi >= 8 - 1e-9 && a.lo <= 0.3); }
  const n = picture({ ...SHOTS.night, night: 0.82, open: 50 }); assert.ok(n.mean > 0.2 && n.mean < 0.38, `a lamplit street a quarter of an hour after sunset: ${n.mean.toFixed(3)}`);
});
test('the table and the plain numbers agree, and a new hour is worked out bit by bit', () => {
  const p = printOf(), f = curve(p.a, p.d, p.mid, p.top), T = fill(new Uint8Array(LUT ** 3 * 4), p), o = [0, 0, 0]; let worst = 0; assert.ok(Math.abs(light(shaped(0.18)) - 0.18) < 1e-9 && shaped(REACH) === 1 && shaped(0) === 0); assert.ok(LAST.includes(`${SHAPE}.*min(x,vec3(${REACH}.))`), 'the shader reads the table with the same scale');
  const read = (c) => { const u = c.map((v) => shaped(v) * (LUT - 1)), i = u.map((v) => Math.min(LUT - 2, v | 0)), t = u.map((v, k) => v - i[k]), r = [0, 0, 0]; for (let q = 0; q < 8; q++) { const a = q & 1, b = (q >> 1) & 1, d = q >> 2, w = (a ? t[0] : 1 - t[0]) * (b ? t[1] : 1 - t[1]) * (d ? t[2] : 1 - t[2]), n = (((i[2] + d) * LUT + i[1] + b) * LUT + i[0] + a) * 4; for (let k = 0; k < 3; k++) r[k] += (w * T[n + k]) / 255; } return r; };
  let sum = 0, n = 0; for (let i = 0; i < 400; i++) { const k = 0.002 * 2 ** ((i % 40) / 3.4), c = [k * (0.4 + ((i * 7) % 10) / 8), k, k * (0.3 + ((i * 3) % 10) / 7)], a = read(c); develop(...c, p, f, o); const d = Math.max(...a.map((v, q) => Math.abs(v - o[q]))); worst = Math.max(worst, d); sum += d; n++; } assert.ok(worst < 0.03 && sum / n < 0.006, `worst ${worst.toFixed(3)}, mean ${(sum / n).toFixed(4)}`);
  const F = createFilm(), v0 = F.tex.version, was = F.tex.image.data[4 * (LUT * LUT * 12 + LUT * 12 + 12)]; F.set({ night: 0.004 }); assert.ok(!F.busy, 'a breath of change is not worth it'); let k = 0; do { F.set({ night: 1 }); k++; } while (F.busy && k < 99); assert.ok(k > 8 && k <= LUT, `${k} frames`); assert.equal(F.tex.version, v0 + 1); assert.notEqual(F.tex.image.data[4 * (LUT * LUT * 12 + LUT * 12 + 12)], was); F.set({ night: 0 }, true); assert.ok(!F.busy && F.tex.image.data[4 * (LUT * LUT * 12 + LUT * 12 + 12)] === was, 'and at once for the first picture of a place'); F.dispose();
});
test('the shaders of the film keep what others read from them', () => { assert.ok(/gl_FragColor=vec4\(exp2\(now\?want/.test(EYE), 'first number: the opening'); assert.ok(EVEN.includes('.45') && LAST.includes('texture(tF,')); for (const s of [EVEN, EYE, LAST]) { let d = 0; for (const c of s) { if (c === '{') d++; if (c === '}') d--; assert.ok(d >= 0); } assert.equal(d, 0); } });

test('depth of field comes softly while somebody asks for it, goes by itself, never on low nor while the card is busy, and a sharp head does not spread into the street', () => {
  const view = { rest: 0, blur: 0, focus: 0 }, S = sharpOf(view, false); assert.equal(sharpOf(view, false), S, 'one for all who ask'); for (let i = 0; i < 60; i++) { S.ask(1.9, 0.55); S.step(1 / 60); } assert.ok(view.blur > 0.5 && Math.abs(view.focus - 1.9) < 0.01); let last = view.blur; for (let i = 0; i < 90; i++) { S.step(1 / 60); assert.ok(view.blur <= last && last - view.blur < 0.09); last = view.blur; } assert.equal(view.blur, 0);
  S.step(1 / 60, true); assert.ok(view.blur > 0 && view.focus === 0.8, 'one\'s own face in the phone'); view.rest = 1; for (let i = 0; i < 90; i++) { S.ask(2, 0.5); S.step(1 / 60); } assert.equal(view.blur, 0); const weak = { rest: 0, blur: 0 }, W = sharpOf(weak, true); W.ask(2, 0.5); W.step(1 / 60); assert.equal(weak.blur, 0);
  const loop = LAST.slice(LAST.indexOf('if(uD.y>0.)'), LAST.indexOf('if(uD.w>0.)')); assert.ok(loop.split('tDepth').length === 3, 'every look asks how sharp it is there'); assert.ok(/float side\(vec2 o\)/.test(LAST) && loop.split('soft(side(').length === 3, 'next to something sharp a pixel stays as it is: the smoothed outline of a head is not cut into steps');
});
