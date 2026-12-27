// When hour, weather, place or size jump, the picture goes on softly, and one broken number does not live on in the passes that remember.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { hops, jumps, shareOf, SANE, CARRY } from '../src/walk/gfx/melt.js'; import { SRC, LAY, SETTLE } from '../src/walk/gfx/rays.js'; import { TAA } from '../src/walk/gfx/upscale.js'; import { JOIN, EYE, KEEP } from '../src/walk/gfx/passes.js';
const day = { x: 0, y: 0, inside: false, alt: 30, night: 0, white: 0, wet: 0, rain: 0, snow: 0, cloud: 0.2, fog: 0 };
test('walking, driving, a day in fast motion and weather that draws in are no jumps', () => { assert.equal(jumps(day, { ...day, x: 1.4 }), 0); assert.equal(jumps(day, { ...day, x: 9 }), 0, '35 m/s at four pictures a second'); assert.equal(jumps(day, { ...day, alt: 30.13, cloud: 0.21, wet: 0.02 }), 0); assert.equal(jumps(day, { ...day, x: 60 }, true), 0, 'on a train'); });
test('a button, a leap: the picture melts; a door is a cut', () => { assert.equal(jumps(day, { ...day, alt: -20, night: 1 }), 'light'); assert.equal(jumps(day, { ...day, snow: 0.6 }), 'light'); assert.equal(jumps(day, { ...day, white: 1 }), 'light'); assert.equal(jumps(day, { ...day, x: 200 }), 'place'); assert.equal(jumps(day, { ...day, inside: true, night: 1 }), 0); });
test('the last picture fades without a step and is gone at the end', () => {
  for (const ready of [0, 0.15, 0.4]) { let was = shareOf(0, 0.6, ready ? -1 : 0); assert.equal(was, 1); for (let t = 0; t < 1.2; t += 1 / 60) { const v = shareOf(t, 0.6, t < ready ? -1 : ready); assert.ok(v <= was + 0.03 && was - v < 0.08, `${ready} ${t}: ${was} -> ${v}`); was = v; } assert.ok(was < 1e-6); }
});
test('every pass that remembers asks whether a number is one', () => { for (const [k, f] of Object.entries({ SRC, LAY, SETTLE, TAA, JOIN, CARRY })) { assert.ok(f.includes(SANE), k); assert.ok(f.split('odd(').length > 2, k); } assert.match(EYE, /o\.r<1e6/); assert.ok(!/w\.z\/w\.w/.test(LAY + KEEP), 'how far away something was is asked in a way that holds when the near plane moves'); });
test('from the eyes of the player to behind his back the picture melts, a step does not', () => { assert.ok(hops(day, { ...day, x: 1.6 })); assert.ok(!hops(day, { ...day, x: 0.3 })); assert.ok(!hops(day, { ...day, x: 1.6, inside: true })); });
test('the first picture after a leap is no moving one', () => { assert.match(readFileSync(new URL('../src/walk/view.js', import.meta.url), 'utf8'), /if \(fresh\) prev\.copy\(VP\);/); });
test('a changed size does not start the picture again', () => { const f = readFileSync(new URL('../src/walk/view.js', import.meta.url), 'utf8'); assert.ok(!/return \(fresh = true\)/.test(f)); assert.match(f, /fresh = !old/); assert.match(f, /moveIn\(r\)/); });

test('a new panorama for windows and cars flows over the old one in even steps and nothing of the old is left', async () => {
  const { share, FLOW } = await import('../src/walk/gfx/cube.js'); let shown = 3, last = 3; for (let i = 0; i < 12; i++) { shown += (0 - shown) * share(i, 12); assert.ok(Math.abs(last - shown - 0.25) < 1e-9, `step ${i}`); last = shown; } assert.equal(shown, 0);
  const D = [...FLOW.fragmentShader.matchAll(/vec3\(([^()]*)\)/g)].slice(0, 6).map((m) => m[1]); assert.equal(D.length, 6, 'a direction for every side'); assert.equal(new Set(D).size, 6);
});
test('the film is open for the same short time at sixty pictures a second and at five, and not at all right after a cut', async () => {
  const { shutter } = await import('../src/walk/gfx/melt.js'), way = (fps, speed) => shutter(1 / fps) * (speed / fps); // speed in pixels a second, the answer in pixels
  for (const fps of [30, 20, 10, 5]) assert.ok(Math.abs(way(fps, 1200) - 10) < 0.01, `${fps}: ${way(fps, 1200)}`); assert.ok(way(60, 1200) <= 10 && way(60, 1200) > 6, 'and no more than a third of the way'); for (let n = 0; n < 4; n++) assert.equal(shutter(1 / 60, n), 0); assert.ok(shutter(1 / 60, 4) > 0);
  const film = readFileSync(new URL('../src/walk/gfx/film.js', import.meta.url), 'utf8'), view = readFileSync(new URL('../src/walk/view.js', import.meta.url), 'utf8'); assert.match(film, /mv\*min\(uShut,26\.\/L\)/); assert.match(view, /uShut\.value = shut\(dt, since, cam\)/); assert.match(view, /since = fresh \? 0 : since \+ 1/);
});
test('the shutter is for things that rush past: nearly shut while one turns the view, shut altogether when there are few pictures a second', async () => {
  const { createShutter, shutter } = await import('../src/walk/gfx/melt.js'), T = await import('three'), run = (fps, turn, v = 0) => { const f = createShutter(), cam = new T.PerspectiveCamera(); let a = 0, o = 0; for (let i = 0; i < fps * 2; i++) { cam.quaternion.setFromAxisAngle({ x: 0, y: 0, z: 1 }, (a += turn / fps)); cam.position.x += v / fps; o = f(1 / fps, 9, cam); } return o; };
  const full = shutter(1 / 60); assert.ok(Math.abs(run(60, 0) - full) < 1e-6 && Math.abs(run(60, 0, 25) - full) < 1e-6, 'a resting eye and straight on in a fast car: as before'); assert.ok(run(60, 1.5) < full * 0.1, `turning on foot: ${run(60, 1.5)}`); assert.ok(run(60, 1.5, 20) > full * 0.45, 'in a car in a bend half of it'); for (const fps of [44, 30, 20]) assert.equal(run(fps, 0, 20), 0); assert.ok(run(144, 0) > 0.3);
});
