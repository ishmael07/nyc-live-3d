// The look of the zoomed-in map: glass that mirrors, windows that burn as on foot, crossings that do not burn out, the light of the great screens, and a near view that is as bright as the map it takes over from.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
globalThis.document ||= { createElement: () => ({ getContext: () => ({}) }) };
const S = await import('../src/city/shaders.js'), K = await import('../src/city/kerbs.js'), Q = await import('../src/city/screens.js'), { eyeOf } = await import('../src/walk/gfx/film.js');
const lamps = fs.readFileSync(new URL('../src/walk/gfx/lamplight.js', import.meta.url), 'utf8');

test('the same office windows burn on the map and on foot: one text for both', () => {
  assert.ok(S.GLSL_BURNS?.length > 300 && lamps.includes(S.GLSL_BURNS), 'burns() of the map is not the one of the game'); assert.ok(S.BUILD_FS.includes(S.GLSL_BURNS) && S.BUILD_FS.split('burns(').length > 3, 'and the walls ask it');
  const chunk = fs.readFileSync(new URL('../src/walk/city/chunk.js', import.meta.url), 'utf8'); assert.ok(chunk.includes('0.42') && S.BUILD_FS.includes('.42*uShare.y'), 'the share of an office house');
});
test('the panes of a tower mirror a sky and a city, and what is finer than a pixel is left out', () => {
  const f = S.BUILD_FS; assert.ok(f.includes('refl=outlook(N,reflect(-V,N)') && !/\bshd\b/.test(f), 'no loose dashes in place of a mirror'); const o = /vec3 outlook\([\s\S]*?\n\}/.exec(f)[0], low = o.replace(/#ifdef HQ[\s\S]*?#endif/g, '');
  assert.ok(o.split('fwidth(').length > 3 && !/fwidth|h12\(|vnoise\(/.test(low), 'a weak phone gets the slope of the sky alone'); assert.ok(!/texture|texelFetch/.test(o), 'no picture is read for it'); assert.match(f, /calm=1\.-smoothstep\([^;]+max\(px\/l,pz\/t\)/, 'the panes hang less crooked the smaller they get');
});
test('a tower of glass is a body: the side in the sun is brighter than the one in the shade, and shadows lie on it', () => { // it had one tone all round, and before the river one seemed to look through it
  const f = S.BUILD_FS, g = /vec3 glass=tint\*light[^;]*;/.exec(f)?.[0] || ''; assert.match(g, /\+uSunCol\*max\(dot\(N,uSun\),0\.\)\*sh\*\.3183\*coat\*\(1\.-night\)\*mix\(vec3\(\.14\),vC\*\.34,\.5\)/, 'the sun itself, behind the shadows');
  const [, share] = /return mix\(c,air,(\.\d+)-/.exec(f); assert.ok(+share <= 0.3, `${share} of every pane is the bare sky, whatever stands before it`); const snow = +/vec3 roof=mix\([^;]*vec3\((\.\d+)\),uCover\.x\)/.exec(f)[1]; assert.ok(snow <= 0.5, 'white roofs in the panes do not look like roofs behind them');
});
test('behind glass live people too: their lamps have the colours of all the others, and from afar the house is as bright as from close by', () => {
  const m = /on\.x=mix\(step\(1\.-p,r4\.y\)\*(\.\d+),p\*(\.\d+),k\); home=mix\(bulb\(fract\(r4\.x\*7\.13\),r4\.z\),MEAN,k\)/.exec(S.BUILD_FS), b = /return c\*\((\.\d+)\+(\.\d+)\*dim\)/.exec(S.BUILD_FS); assert.ok(m && b, 'lamps of many colours close by, their mean from afar');
  const near = +m[1] * (+b[1] + +b[2] / 2); assert.ok(Math.abs(near - +m[2]) < 0.02, `${near.toFixed(3)} against ${m[2]}`);
});
test('a phone does not reckon what it does not show: no lit rooms by day, no light of the great screens', () => {
  const f = S.BUILD_FS, cut = (t, hq) => { let on = [true]; return t.split('\n').filter((l) => { const m = /^#(ifdef|ifndef|else|endif)\s*(\w*)/.exec(l.trim()); if (!m) return on.every(Boolean); if (m[1] === 'endif') on.pop(); else if (m[1] === 'else') on.push(!on.pop()); else on.push(m[2] !== 'HQ' || (m[1] === 'ifdef') === hq); return false; }).join('\n'); };
  assert.ok(cut(f, true).includes('screenLight(uGlowA,N)') && !cut(f, false).includes('screenLight(uGlowA,N)')); assert.match(f, /if\(night>\.01\)\{ float sd=vSeed\+128\., t2=/);
});
test('where many lamps stand around a crossing the ground is not burnt white', () => {
  const at = [[0, 0], [14, 0], [0, 14], [14, 14], [-8, 7], [22, 7], [7, -9], [7, 23]], L = K.thin(new Float32Array([...at.flatMap(([x, y], i) => [x, y, i % 2]), 300, 300, 1, 330, 300, 2])), of = (i) => ((L[i * 3 + 2] + 0.01) % 1) - 0.01, KIND = [[20, 0.58], [23, 0.52], [12, 0.46]];
  for (let i = 0; i < 8; i++) assert.equal(Math.floor(L[i * 3 + 2]), i % 2, 'a lamp stays of its kind'); assert.ok(of(8) < 1e-6 && of(9) < 1e-6 && of(0) > 0.1 && Math.max(...[...L].filter((_, i) => i % 3 === 2).map((v) => v % 1)) < 0.45);
  const over = (thin) => { let m = 1; for (let i = 0; i < 8; i++) { const [r0, a0] = KIND[Math.floor(L[i * 3 + 2])], d = Math.hypot(L[i * 3] - 7, L[i * 3 + 1] - 7); for (const [kr, ka] of [[1, 1], [0.45, 1.2]]) { const q = d / (r0 * kr); if (q < 1) m *= 1 + ((1 - q * q) ** 2 * a0 * ka) / (thin ? 1 + 5 * of(i) : 1); } } return m; }; // each pool lies over the ones below: ground * (1 + light)
  assert.ok(over(false) > 4, `it was ${over(false).toFixed(1)} times as bright as the bare ground`); assert.ok(over(true) > 1.5 && over(true) < 3, `now ${over(true).toFixed(1)}`); assert.ok(K.GLOW_VS.includes('vA/=1.+5.*crowd'));
  const again = K.thin(L.slice()); for (let i = 0; i < L.length; i++) assert.ok(Math.abs(again[i] - L[i]) < 1e-6, 'a tile that is filled twice gives the same');
});
test('the great screens throw their own colours on the square', () => {
  const G = Q.glows(12); assert.ok(G.length === 12 && Q.glows().length <= 18); for (const g of G) { assert.ok(Math.abs(g[0] + 480) < 260 && Math.abs(g[1] - 2000) < 420 && g[2] > 3 && g[2] <= 40, g.join()); for (const v of g.slice(3)) assert.ok(v >= 0 && v <= 1); }
  const tone = new Set(G.map((g) => `${Math.round((g[4] / g[3]) * 5)}|${Math.round((g[5] / g[3]) * 5)}`)); assert.ok(tone.size > 5, `${tone.size} colours`); assert.ok(S.BUILD_FS.includes('screenLight(uGlowA,N)'), 'and on the fronts across the street');
});
test('the near view opens for the light of the hour, not for what stands below the eye', () => {
  for (const [name, s] of [['day', { open: 3 }], ['snow', { open: 3, white: 1 }], ['low sun', { open: 5, golden: 1 }]]) {
    const a = eyeOf({ ...s, sky: 0.3, high: 1 }), { goal, say, white } = a, b = eyeOf({ ...s, sky: 1, high: 1 }); assert.equal(goal, b.goal, name); assert.equal(white, b.white, name); assert.ok(say >= 0.7, `${name}: a street one stop darker is opened by ${(1 - say).toFixed(2)} of a stop, not a whole one`);
  }
  assert.ok(eyeOf({}).say < 0.1, 'on foot the eye looks for itself, as before'); const v = fs.readFileSync(new URL('../src/walk/view.js', import.meta.url), 'utf8'); assert.match(v, /now\.high = !inside && api\.heart \? 1 : 0; eyeOf\(now, aim\)/);
});
test('at night above the great screens the near view closes its eye: the snow in the street does not burn out', () => {
  const at = (o) => ({ ...eyeOf({ night: 1, white: 1, ...o }) }), sq = at({ high: 1, square: 1 }), side = at({ high: 1 }), foot = at({ square: 1 });
  const snow = 5, seen = (o, own) => snow * 2 ** (Math.log2(own) * (1 - o.say) + Math.log2(o.open) * o.say); // 80 lux of the screens on snow are 5 of our units; own: the opening that the eye finds by itself
  assert.ok(seen(sq, 0.1) < 0.9 && seen(sq, 0.1) > 0.3, `snow at ${seen(sq, 0.1).toFixed(2)} of white`); assert.ok(Math.abs(Math.log2(seen(sq, 0.1) / seen(sq, 0.4))) < 0.5, 'whatever stands in the picture'); assert.equal(side.open, 1.6, 'a street without screens as before'); assert.equal(foot.open, 1.6, 'on foot as before'); assert.ok(foot.say < 0.3);
  assert.ok(sq.lit * sq.open > 0.7 && Math.abs(sq.lit * sq.open - side.lit * side.open) < 1e-6, 'lit rooms stand equally bright on the picture, however far the eye has closed');
  const m = fs.readFileSync(new URL('../src/walk/city/material.js', import.meta.url), 'utf8'), v = fs.readFileSync(new URL('../src/walk/view.js', import.meta.url), 'utf8'); assert.match(m, /if\(uHi\.x>0\.&&on>[^\n]*uHi\.y/, 'rooms seen from above'); assert.match(v, /const h = !inside && api\.heart && !api\.landing \? 1 : 0, u = W\.uHi\.value/, 'and only from there'); assert.match(v, /u\.x = fresh \? h : u\.x \+ Math\.max\(-dt \* 2, Math\.min\(dt \* 2, h - u\.x\)\)/, 'over half a second'); const a = fs.readFileSync(new URL('../src/walk/above.js', import.meta.url), 'utf8'), lead = a.slice(a.indexOf('    lead(cam, t)'), a.indexOf('    hand(toFoot)')), step = a.slice(a.indexOf('  function step('), a.indexOf('  function room(')); assert.match(lead, /view\.landing = true/, 'on the way down to the street it is the street already'); assert.match(step, /view\.landing = false/);
});
test('the same rooms burn on the map and in the near view', () => {
  const f = S.BUILD_FS, m = fs.readFileSync(new URL('../src/walk/city/material.js', import.meta.url), 'utf8'), g = fs.readFileSync(new URL('../src/walk/mat/glsl.js', import.meta.url), 'utf8'), bare = (s) => s.replace(/\s+/g, '').replace(/dice1|m_uh/g, 'H');
  assert.ok(!/float sd=\(vSeed\+128\.\)\/255\./.test(f) && f.split('float sd=vSeed+128.,').length === 3, 'the number of a house counts from 0 to 255 in burns(), as the walk mode gives it'); assert.match(m, /burn\(vec2\(i,f\+1\.\),r,seed\)/); assert.match(m, /seed=by\(vB\.z,3\)/);
  const four = (t, name) => bare(new RegExp(`vec4 ${name}\\([\\s\\S]*?ivec2 i ?= ?ivec2\\(floor\\(p\\)\\);([\\s\\S]*?)\\}`).exec(t)[1]).replace('uint(int(k))', 'uint(k)'); assert.equal(four(f, 'dice'), four(g, 'm_hs4'), 'the same dice');
  assert.match(m, /vec2\(i,f\+1\.\)\+vec2\(seed\*3\.,17\.\),21\./); assert.match(f, /dice\(id\+vec2\(sd\*3\.,17\.\),21\)/); assert.match(m, /m_hs4\(vec2\(floor\(s\*1\.25\+\.37\)\+floor\(N\.x\*3\.\+\.5\)\*257\.\+by\(vB\.z,3\)\*7\.,floor\(z\*\.77\+\.31\)\+floor\(N\.y\*3\.\+\.5\)\*131\.\),31\.\)/); assert.match(f, /\*1\.25\+\.37\)\+floor\(N\.x\*3\.\+\.5\)\*257\.\+\(vSeed\+128\.\)\*7\.,floor\(\(fl\+k1\.z\)\*\.77\+\.31\)\+floor\(N\.y\*3\.\+\.5\)\*131\.\),31\)/);
  assert.ok(S.GLSL_BULB && m.includes('${GLSL_BULB}') && f.includes(S.GLSL_BULB), 'with the same lamps'); assert.match(fs.readFileSync(new URL('../src/city/buildings.js', import.meta.url), 'utf8'), /off\(env\.t\)/, 'and as few of them at the weekend');
});
test('seen from above the towers of the near view are the ones of the map: the same tint, and a sky in their panes', () => {
  const m = fs.readFileSync(new URL('../src/walk/city/material.js', import.meta.url), 'utf8'), g = fs.readFileSync(new URL('../src/walk/gfx/mirror.js', import.meta.url), 'utf8'); assert.ok(S.GLSL_TINT && S.BUILD_FS.includes(S.GLSL_TINT) && m.includes('${GLSL_TINT}')); assert.match(m, /if\(uHi\.x>0\.&&uUnder<\.5\)\{ gF0=/); assert.match(g, /float gAbove=0\.;/); assert.match(g, /if\(gAbove>0\.\)\{[^}]*skyAt/, 'nothing of it is worked out on foot'); assert.match(g, /return c\+over; \}/, 'the sky in the coat reaches the pane'); assert.match(m, /if\(uHi\.x>0\.&&uUnder<\.5\)\{[^}]*gTw=tintOf\(hash2\(vec2\(seed-128\.,4\.4\)\)\);[^}]*gAbove=uHi\.x;/, 'in the tint of this house'); assert.match(m, /if\(coat&&uHi\.x>0\.&&uUnder<\.5\) bd=mix\(bd,mix\(bd,vec3\(dot\(bd,[^;]*,uHi\.x\);/, 'and the panels between the storeys no greener than there: Court Square was mint'); assert.match(m, /if\(coat&&uHi\.x>0\.&&uUnder<\.5\) th=mix\(th,vec3\(dot\(th,[^;]*uHi\.x\*uNight\);/, 'nor do its lit offices shine green'); assert.match(S.BUILD_FS, /tintOf\(h12\(vec2\(vSeed,4\.4\)\)\)/); const body = (t, name) => new RegExp(`float ${name}\\(vec2 p\\)\\{([^}]*)\\}`).exec(t)[1]; assert.equal(body(fs.readFileSync(new URL('../src/city/shaders.js', import.meta.url), 'utf8'), 'h12'), body(fs.readFileSync(new URL('../src/walk/shade.js', import.meta.url), 'utf8'), 'hash2'), 'drawn with the same dice');
});
test('a tower that rises from the middle of a wall goes on with its windows', async () => {
  const { Mesh, addHome } = await import('../src/city/mesh.js'), { FLAG } = await import('../src/city/record.js'), box = (x0, y0, x1, y1) => Float64Array.from([x0, y0, x1, y0, x1, y1, x0, y1]), c = [90, 90, 90], one = { type: 5, first: 0, storey: 0, start: 0, style: 1, shape: 0, wall: c, side: c, trim: c, corn: c, roof: c, kind: 0, par: 0.6, base: 0, top: 30, seed: 7, flags: FLAG.plain | FLAG.edges, edges: [0, 0, 0, 0], rings: [box(0, 0, 40, 20)], things: [] };
  const M = new Mesh(0.15); M.under = []; addHome(M, one); const n = M.n; addHome(M, { ...one, flags: one.flags | FLAG.step, base: 30, top: 60, rings: [box(12, 0, 30, 20)] });
  const S = []; for (let i = n; i < M.n; i++) if (M.nor[i * 4 + 1] < -100) S.push([M.wall[i * 2], M.wall[i * 2 + 1]]); assert.ok(S.length >= 4); assert.deepEqual([Math.min(...S.map((q) => q[0])), Math.max(...S.map((q) => q[0])), ...new Set(S.map((q) => q[1]))], [1200, 3000, 4000], 'counted from the corner of the wall below, along all of it');
});
test('a tower of glass goes down as glass behind a lower neighbour, as on the map', async () => { // 15 William Street: between two roofs of the neighbour stood a wall of speckled stone, 25 m high
  const { plan, farWalls } = await import('../src/walk/city/walls.js'), { readSolids } = await import('../src/walk/city/solids.js'), { SLOT } = await import('../src/walk/city/front/slots.js'), { gunzipSync } = await import('node:zlib'), j = JSON.parse(fs.readFileSync(new URL('fixtures/solids-m.json', import.meta.url))); let n = 0;
  for (const b of readSolids(new Uint8Array(gunzipSync(fs.readFileSync(new URL('fixtures/solids-m.bin', import.meta.url)))), j.size).list) { const h = plan(b, 0, 0, 46), W = h.walls.filter((w) => h.A.curtain && w.from && !w.real && w.L > 3.4 && w.strips.every((s) => s[2] - w.from > 3)); if (!W.length) continue; h.row = 0; const got = [], M = { n: 0, wall: (ax, ay, bx, by, z0, z1, slot) => got.push([ax, ay, z0, z1, slot]), bent() {}, poly() {}, box() {}, use() {} };
    for (const w of W) { got.length = 0; farWalls(M, { ...h, walls: [w], fe: false, feRear: false }); assert.ok(got.some((g) => g[2] < 0 && g[4] !== SLOT.side || h.A.curtain && g[2] < 0 && g[3] > w.from + 1), `house ${h.bin}`); n++; } }
  assert.ok(n > 2, `${n} walls`);
});
test('looked at from above, a wall in the shade gets the light of a free wall, and what was shovelled is not black', () => { // on foot both numbers are 0: 1501 Broadway stood at 45 of 255 beside 135 on the map
  const s = fs.readFileSync(new URL('../src/walk/shade.js', import.meta.url), 'utf8'), g = fs.readFileSync(new URL('../src/walk/ground/glsl.js', import.meta.url), 'utf8'), v = fs.readFileSync(new URL('../src/walk/view.js', import.meta.url), 'utf8');
  assert.match(s, /vec3 E=volE\(vWpos,n\); E=freeE\(E,n\);/); assert.match(s, /vec3 freeE\(vec3 E, vec3 n\)\{ return uHi\.x>0\.&&/); assert.match(v, /W\.uWallE\.value\.set/); assert.match(g, /if\(uHi\.x>0\.&&!rock&&vKind<5\.5\)\{ float k=[^}]*uHi\.x[^}]*sn=max\(sn,k\);/); assert.match(s, /irradiance=mix\(irradiance,freeE\(irradiance,wn\),\.5\);/, 'half of it for all that is no house');
  const day = (o) => eyeOf({ night: 0, white: 1, ...o }), hi = { ...day({ high: 1 }), V: [...day({ high: 1 }).V] }, foot = day({ sky: 0.62 }); assert.ok(hi.V[1] > foot.V[1] * 1.2, 'the eye lifts the shade');
  const low = (h) => eyeOf({ night: 0, golden: 1, white: 1, high: h }).open / eyeOf({ night: 0, white: 1, high: h }).open; assert.ok(low(1) < 0.7 && low(0) === 1, 'under a low sun the picture from above is not opened to noon: Hudson Yards stood at 129 of 255 beside 105 on the map');
});
