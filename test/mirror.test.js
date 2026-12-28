// What glass shows of the world outside (src/walk/gfx/mirror.js): the rule for the made-up houses across the street, run as plain numbers.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GLSL_MIRROR } from '../src/walk/gfx/mirror.js';
import { swallowed } from './lib/comments.mjs';

const at = GLSL_MIRROR.indexOf('float barred('), body = at < 0 ? 'return 1;' : GLSL_MIRROR.slice(GLSL_MIRROR.indexOf('{', at) + 1, GLSL_MIRROR.indexOf('}', at)).replace(/\bfloat\b/g, 'let').replace(/(\d)\.(?![\d.])/g, '$1').replace(/(\W)\.(\d)/g, '$10.$2');
const barred = new Function('R', 'V', 'd', `const smoothstep=(a,b,x)=>{ const t=Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t); }, flatDot=(a,b)=>(a[0]*b[0]+a[1]*b[1])/(Math.hypot(a[0],a[1])*Math.hypot(b[0],b[1])); ${body}`);
const way = (deg) => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180), 0.05], N = 0;

test('whoever looks straight at a pane from far away proves that no house stands before it', () => {
  assert.ok(barred(way(N), way(N), 1200) < 0.02, 'a tower across the river, straight on'); assert.ok(barred(way(12), way(-12), 400) < 0.12, 'nearly straight on, down a long street');
  assert.ok(barred(way(N), way(N), 20) > 0.98, 'from the other side of the street the house behind one is mirrored'); assert.ok(barred(way(70), way(-70), 300) > 0.98, 'along an avenue the houses opposite are');
  assert.ok(barred(way(70), way(-70), 1000) < 0.02, 'a tower across the river seen from the side: its row of houses was torn into rags');
});
test('both cities ask for it, and a pane smaller than a point hangs true: the torn edge was noise', () => {
  const old = readFileSync(new URL('../src/walk/gfx/city.js', import.meta.url), 'utf8'), near = readFileSync(new URL('../src/walk/city/material.js', import.meta.url), 'utf8');
  assert.match(old, /mirrored\(vW,R,Gn,vTop,night,barred\(R,V,dist\)\)/); assert.match(near, /uMade\*barred\(R,/); assert.match(old, /w\*=1\.-smoothstep\([^)]*max\(fu,fv\)\)/);
});
test('from above a pane shows the street and the roofs, never the sky, and they are white in snow', () => { // 1540 Broadway stood cream on the way from the map into the game: its panes looked down and showed the bright sky at the horizon
  const f = GLSL_MIRROR.slice(GLSL_MIRROR.indexOf('vec3 mirrored0('), GLSL_MIRROR.indexOf('vec3 mirrored(')), low = f.match(/vec3 low=mix\(vec3\(\.12\),vec3\(([.\d]+),[^)]*\),uSnow\)/), rule = f.match(/c=mix\(c,low,smoothstep\((-[.\d]+),(-[.\d]+),R\.z\)\); if\(made<=0\.\) return c;/); assert.ok(low && +low[1] > 0.35, 'snow in the street'); assert.ok(rule, 'whoever looks down, also where no house can stand opposite');
  const share = (z) => { const [a, b] = [+rule[1], +rule[2]], t = Math.min(1, Math.max(0, (z - a) / (b - a))); return t * t * (3 - 2 * t); }; assert.equal(share(0.1), 0); assert.equal(share(-0.5), 1); assert.match(f, /if\(uUnder>\.5\|\|\(made<=0\.&&R\.z>-\.02\)\) return c;/);
  const map = readFileSync(new URL('../src/city/shaders.js', import.meta.url), 'utf8'); assert.match(map, /mix\(\.24,\.60,uCover\.x\)/, 'the panes of the map know the snow too'); for (const n of ['rn', 'low']) assert.match(f.replace(/\/\/.*/g, ''), new RegExp(`(?:float|vec3) ${n}=`), `${n} is not in a comment`); assert.deepEqual(swallowed(readFileSync(new URL('../src/walk/gfx/mirror.js', import.meta.url), 'utf8')), []);
});
test('from above the panes of the near view take their light from the same roofs and streets as those of the map: in the whole sun, not in the blue of the sky alone', () => {
  const f = GLSL_MIRROR.slice(GLSL_MIRROR.indexOf('vec3 mirrored0('), GLSL_MIRROR.indexOf('vec3 mirrored(')), q = /low=mix\(low,mix\(vec3\(([.\d]+),([.\d]+),([.\d]+)\),vec3\(([.\d]+)\),uSnow\),gAbove\)\*\(E\+uSunE\*max\(uSunV\.z,0\.\)\*mix\(\.3,1\.,gAbove\)\)\*\.3183;/.exec(f); assert.ok(q, 'the ground of the map, only from above');
  const roof = [0.21, 0.195, 0.18], road = 0.05, map = roof.map((v) => v + (road - v) * 0.36); map.forEach((v, i) => assert.ok(Math.abs(v - +q[i + 1]) < 0.015, `${v} and ${q[i + 1]}`)); assert.ok(Math.abs(0.44 + (0.10 - 0.44) * 0.36 - +q[4]) < 0.015, 'and in snow');
  const near = readFileSync(new URL('../src/walk/city/material.js', import.meta.url), 'utf8'), t = /gTw=mix\(mix\([^;]*?\*vec3\(([.\d]+),([.\d]+),([.\d]+)\),gTw,uNight\)/.exec(near); assert.ok(t && +t[1] / +t[3] > 0.92, 'no blue of its own on top of it');
});
test('from above a tower without a measured record mirrors as the measured ones beside it, and the bare parts of a tower of glass are panels of glass', () => {
  const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8'), old = read('../src/walk/gfx/city.js'), own = read('../src/walk/city/material.js');
  const a = /if\(st==3\.&&uHi\.x>0\.&&uUnder<\.5\)\{([^}]*)\}/.exec(old); assert.ok(a, 'only from above'); for (const q of ['max(F,.32)', 'gAbove=uHi.x', 'vec3(.87,.865,.88)', 'tintOf(']) assert.ok(a[1].includes(q) && own.includes(q.replace('max(F,.32)', 'coat?.32:.22')), q); assert.ok(old.indexOf('gAbove=uHi.x') < old.indexOf('mirrored(vW,R'), 'before the pane is asked what it shows');
  { const f = /alb=mix\(alb,dot\(alb,vec3\(\.3,\.59,\.11\)\)\*vec3\(([.\d]+),([.\d]+),([.\d]+)\),uHi\.x\)/.exec(old); assert.ok(f, 'the frames too, and only from above'); assert.ok(+f[1] < +f[2] && +f[2] < +f[3] && +f[3] < 1, 'cooler and darker than the wall on foot'); }
  assert.match(own, /if\(bare&&uHi\.x>\.5&&!shopz&&!gStack&&cov<=0\.&&int\(vA\.x>>24u\)==7\)\{ cladding\(/); assert.match(own, /mix\(smoothstep\(\.55,\.85,m_vno\([^;]*,65\.\)\),\.21,smoothstep\(\.05,\.16,kP\)\)/, 'flakes smaller than a point of the picture are even');
});
