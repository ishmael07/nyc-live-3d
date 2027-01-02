// The clean picture in numbers: the formulas are read from the text of the shaders, so that the test cannot go its own way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TAA, MOVE, halton } from '../src/walk/gfx/upscale.js';
import { LAST } from '../src/walk/gfx/film.js';
import { OUT2 } from '../src/walk/shade.js';

const js = (s) => s.replace(/(\d)\.(?!\d)/g, '$1').replace(/\b(sqrt|min|max|floor)\b/g, 'Math.$1');
test('sharpening sharpens: a line stands out more, never by much, and a flat picture stays as it is', () => {
  const m = /w=(-?sqrt\(.*?\))\*uP\.y; e=clamp\((.*?),0\.,\.998\);/.exec(LAST); assert.ok(m, 'the formula is there'); const f = new Function('e', 'a', 'b', 'c', 'd', 'S', `const clamp=(x,p,q)=>Math.max(p,Math.min(q,x)), mn=Math.min(a,b,c,d,e), mx=Math.max(a,b,c,d,e), w=${js(m[1])}*S; return ${js(m[2])};`);
  for (const s of [0.05, 0.07]) { assert.ok(Math.abs(f(0.4, 0.4, 0.4, 0.4, 0.4, s) - 0.4) < 1e-9); const dark = f(0.3, 0.5, 0.5, 0.3, 0.3, s), bright = f(0.7, 0.5, 0.5, 0.7, 0.7, s); assert.ok(dark < 0.3 && dark > 0.25, `${dark}`); assert.ok(bright > 0.7 && bright < 0.75, `${bright}`); assert.ok(f(0.02, 0.9, 0.9, 0.02, 0.02, s) > -0.04, 'next to black nothing is torn open'); }
});
test('the past is read with weights that add up to one and leave a pixel alone that has not moved', () => {
  const W = (f) => new Function('f', `return [${[0, 1, 2, 3].map((k) => js(new RegExp(`w${k}=(.*?)(?:, w${k + 1}=|, w12=)`).exec(TAA)[1])).join(',')}]`)(f);
  for (let f = 0; f <= 1; f += 0.125) { const w = W(f), v = W(1 - f); assert.ok(Math.abs(w.reduce((a, b) => a + b) - 1) < 1e-9); assert.ok(Math.abs(w[1] - v[2]) < 1e-9 && Math.abs(w[0] - v[3]) < 1e-9, 'the same from both sides'); } assert.deepEqual(W(0).map((x) => Math.round(x * 1e6) / 1e6 + 0), [0, 1, 0, 0]);
});
test('the fourth number of the past keeps its five meanings apart, also when two neighbours are read as one', () => {
  const half = (x) => { const e = Math.floor(Math.log2(Math.abs(x) || 1e-9)), s = 2 ** (e - 10); return Math.round(x / s) * s; }; // what a half float can hold
  for (const lock of [0, 1, 7, 8, 15]) for (const n of [0, 1, 17, 63]) { const a = half(lock + n / 64); assert.equal(Math.floor(a), lock); assert.equal(Math.round((a - Math.floor(a)) * 64), n); assert.ok(a < 16); }
  assert.ok((60 + 0) / 2 > 24 && (60 + 15.98) / 2 > 24, 'hair is still known beside anything'); assert.ok((-60 + 15.98) / 2 < -0.5 && (-20 + 15.98) / 2 < -0.5, 'and so is what moves'); assert.ok(-20 > -24 && -60 / 2 < -24, 'somebody before a car is told from the car itself, also half and half'); for (const s of ['>24.&&m.w<.3', '<(own?-24.:-.5)||max(', 'own?-20.-min(', ':60.:len>.25&&m.w>0.?-60.']) assert.ok(TAA.includes(s), s);
  assert.ok(Math.abs(half(-0.25)) < 0.5 && half(-0.25) < -0.02 && (-0.25 + 0) / 2 < -0.02, 'who stands still in the picture is known to the pixel he leaves, and does not make those beside him forget');
  for (const n of [1, 17, 63]) { const a = half(-20 - n / 64); assert.ok(a < -20 && a > -21); assert.equal(Math.round((-a - Math.floor(-a)) * 64), n, 'a car that stays where it is in the picture counts its frames'); } assert.match(TAA, /own\?-20\.-min\(\(calm\?n:min\(cn,23\.\)\)\+1\.,63\.\)\/64\./);
});
/** The part of the shader that decides about the past, run as plain numbers for one pixel of one grey. leaf: thin foliage now, ha0: what the past says of who stood here, len: how far the picture moved, mw: is somebody here now. A past of `past` on foliage of 0.2: what is shown. */
test('foliage that a walker uncovers keeps nothing of his red cap', () => {
  const body = TAA.slice(TAA.indexOf('float ha=hc.a;'), TAA.indexOf('// where the past cannot help')), code = body.replace(/rim=[^;]*?\), gone=/, 'rim=false, gone=').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').replace(/vec2 e=1\.5\/uOut; vec4 nb=[^;]*; left=[^;]*;/, 'left=ha<-.5||ha>24.&&m.w<.3&&leaf<.5;').replace(/vec2 in_=[^;]*; bool off=[^;]*; pv=in_; vec3 h=[^;]*; if\(odd\(h\)\)[^;]*; vec3 ch=/, 'float h=past, off=false; vec3 ch=').replace(/float hn=[^\n]*/, 'float tr=0, cn=0;').replace(/if\(tr>0\.&&same[\s\S]*?\*\.95; \}/, '').replace(/float same=\([^?]*\?/, 'float same=(lo>h||h>hi3)?').replace(/vec3 q=abs\(h0-ch\); n\*=[^;]*;/, 'n*=.5;').replace(/max\(abs\(h0\.r-ch\.r\),max\([^;]*?\)\)\)/, 'Math.abs(h0-ch)').replace(/\b(float|bool|vec3)\b/g, 'let').replace(/(\d)\.(?![\d.])/g, '$1').replace(/\bvar\b/g, 'vr');
  const run = new Function('leaf', 'ha0', 'calm', 'len', 'mw', 'past', 'near', 'own', 'hid', `const smoothstep=(a,b,v)=>{ const t=Math.min(1,Math.max(0,(v-a)/(b-a))); return t*t*(3-2*t); }, min=Math.min,max=Math.max,floor=Math.floor,fract=(x)=>x-Math.floor(x),clamp=(x,a,b)=>min(b,max(a,x)),mix=(a,b,t)=>a+(b-a)*t; const m={w:mw}, hc={a:ha0}, up={w:near??0.3}, uE=0, line=0, vr=0.12; let ctr=0.2, lo=0.14, hi3=0.26, bu=calm?0.5:0.3; ${code} return al*0.2+(1-al)*h;`);
  for (const [calm, mark] of [[false, -60], [false, -0.25], [false, 60], [true, -60]]) { const v = run(1, mark, calm, calm ? 0 : 3, 0, 0.9); assert.ok(v < 0.27, `${calm ? 'standing' : 'walking'}, mark ${mark}: ${v.toFixed(2)}`); }
  // the picture is drawn smaller than it is shown: a pixel far from every sample of this frame weighs next to nothing, and the past won however little it was believed (seen as blue specks of the trousers in the grass behind a runner)
  for (const leaf of [0, 1]) for (const [calm, mark] of [[false, -60], [false, -0.25], [false, 60], [true, -60]]) { const v = run(leaf, mark, calm, calm ? 0 : 3, 0, 0.9, 0.0033); assert.ok(v < 0.23, `between the samples, ${calm ? 'standing' : 'walking'}, mark ${mark}: ${v.toFixed(3)}`); }
  assert.match(TAA, /rim=!calm&&\(any\(lessThan\(pv,vec2\(0\.\)\)\)/, 'what has just come into the picture has no past');
  assert.ok(run(0, 0, false, 3, 0, 0.24, 0.0033) > 0.23, 'where nobody stood the past goes on'); assert.ok(run(0, 0, false, 3, 0, 0.9, 0.0033, false, true) < 0.23 && run(0, 40 / 64, true, 0, 0, 0.9, 0.0033, false, true) < 0.23, 'but not where something without a mark stood nearer: the depth of the picture before knows'); assert.match(MOVE, /if\(texelFetch\(tZ,.*gl_FragColor\.w=-1\./); assert.match(TAA, /bool hid=m\.w<0\.;/);
  assert.match(TAA, /m\.w>=\.3&&!calm\?-\.25/, 'where neither he nor the camera moves nothing is marked: his outline lies now on him and now beside him, and would never come to rest'); assert.ok(run(0, 40 / 64, true, 0, 0, 0.24) > 0.23, 'an outline goes on');
  assert.ok(run(1, 15 + 40 / 64, true, 0, 0, 0.5) > 0.4, 'but a twig that a single picture misses stays');
});
test('while the view turns the past is kept: what only goes past because of that has no mark, and is not thrown away for one', () => {
  // it was: every point that went more than a quarter of a pixel was marked as somebody on the move, so with every turn and every step the picture was the coarse one of a single frame, with stairs on all edges
  const mark = /up\.rgb,al\),(own\?.*)\); \}$/.exec(TAA)[1].replace(/\/\*[\s\S]*?\*\//g, '').replace(/(\d)\.(?![\d.])/g, '$1'), f = new Function('m', 'len', 'own', 'calm', 'al', 'leaf', 'off', 'n', `const floor=Math.floor,min=Math.min,step=(a,x)=>x<a?0:1,uE=0, cn=arguments[8]||0; return ${mark};`);
  const past = f({ w: 0 }, 38, false, false, 0.15, 0, false, 0); assert.ok(past >= 0 && past < 1, `${past}`); assert.equal(f({ w: 0 }, 38, true, false, 0.15, 0, false, 0, 0), -20 - 1 / 64, 'a car on the move counts its pictures too'); assert.equal(f({ w: 0 }, 38, false, false, 0.15, 0, false, 0, 50), 24 / 64, 'no more than 24, for the past grows soft on the way'); assert.equal(f({ w: 0 }, 0, true, true, 0.15, 1, false, 7), -20.125); assert.equal(f({ w: 0.35 }, 38, false, false, 0.15, 0, false, 0), -60); assert.equal(f({ w: 0 }, 38, false, false, 1, 0, false, 0), 0, 'what was just uncovered begins again');
  assert.match(TAA, /bool own=m\.w>0\.&&m\.w<\.1;/); assert.match(readFileSync(new URL('../src/walk/gfx/motion.js', import.meta.url), 'utf8'), />\.5\?\.05:0\./);
});
test('small shifts cover a pixel evenly; textures on high are as fine as the finished picture', () => {
  let x = 0, y = 0; for (let i = 1; i <= 18; i++) { x += halton(i, 2) - 0.5; y += halton(i, 3) - 0.5; } assert.ok(Math.abs(x / 18) < 0.04 && Math.abs(y / 18) < 0.04);
  assert.ok(/#ifdef FINE[\s\S]*#define texture2D fine2[\s\S]*#endif/.test(OUT2)); assert.ok(/return texture\(s,u,log2\(FINE\)\)/.test(OUT2) && (OUT2.match(/textureGrad\(s,u,x\*FINE,y\*FINE\)/g) || []).length === 2, 'both ways of asking mean the same level');
  const [, ultra, high] = /FINE = ultra \? '([\d.]+)' : '([\d.]+)'/.exec(readFileSync(new URL('../src/walk/view.js', import.meta.url), 'utf8')); for (const [g, scale] of [[+high, 0.67], [+ultra, 1]]) assert.ok(Math.log2(g) <= Math.log2(scale) && Math.log2(g) > Math.log2(scale) - 1, `${g} at ${scale}`);
  for (const s of [TAA, MOVE]) { let d = 0; for (const c of s) d += c === '{' ? 1 : c === '}' ? -1 : 0; assert.equal(d, 0); }
});
test('a thin line on something that moves stays a line, and a broad shadow that goes by is not held on to', () => {
  const at = TAA.indexOf('if(tr>0.&&same<1.'), code = TAA.slice(at, TAA.indexOf('*.95; }', at) + 7); assert.ok(at > 0); const k = +/vec2 e=([\d.]+)\/uOut/.exec(code)[1], [, lo, hi] = /smoothstep\((\.\d+),(\.\d+),fin/.exec(code), step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const keep = (past, now) => { const fin = Math.max(...[[1, 0], [0, 1], [0.75, 0.75], [0.75, -0.75]].map(([x, y]) => { const a = past(0, 0) - past(x * k, y * k), b = past(0, 0) - past(-x * k, -y * k); return a * b > 0 ? Math.min(Math.abs(a), Math.abs(b)) : 0; })); return step(+lo, +hi, fin / Math.max(Math.abs(past(0, 0) - now), 0.01)); };
  assert.ok(keep((x) => (Math.abs(x) < 1 ? 0.1 : 0.5), 0.5) > 0.9, 'a joint'); assert.ok(keep((x, y) => (Math.abs(x - y) < 1.2 ? 0.1 : 0.5), 0.5) > 0.9, 'aslant'); assert.equal(keep(() => 0.2, 0.5), 0, 'in the middle of a shadow'); assert.equal(keep((x) => (x < 1 ? 0.2 : 0.5), 0.5), 0, 'at its edge'); assert.match(TAA, /tr=calm\|\|hid\|\|left/);
});
test('single light points on dark cloth are held back, edges, seams and eyes are not', () => {
  const at = TAA.indexOf('if(m.w>0.){ vec3 mu='), code = at < 0 ? '' : TAA.slice(at, TAA.indexOf('\n', at)).replace(/\/\/.*$/, '').replace(/up\.rgb/g, 'up').replace(/vec3\(([\d.]+)\)/g, '$1').replace(/\bvec3\b/g, 'let').replace(/(\d)\.(?![\d.])/g, '$1');
  const run = new Function('P', `const {sqrt,max,min}=Math, mix=(a,b,t)=>a+(b-a)*t, m={w:1}; let nine=0, sq=0, up=P[4]; for(const s of P){ nine+=s; sq+=s*s; } ${code} return up;`), D = 0.15, L = 0.5, grid = (s) => [...s].map((c) => (c === '#' ? L : D));
  assert.ok(run(grid('....#....')) < D + (L - D) * 0.5, 'a single point'); assert.ok(run(grid('#...#....')) < D + (L - D) * 0.7, 'two of them');
  for (const [s, what] of [['.##.##.##', 'an edge'], ['.#..#..#.', 'a seam one point wide'], ['....##.##', 'a corner']]) assert.ok(run(grid(s)) > D + (L - D) * 0.79, what); assert.equal(run(grid('####.####')), D, 'an eye is dark and stays so');
});
