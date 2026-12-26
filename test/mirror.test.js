// What glass shows of the world outside (src/walk/gfx/mirror.js): the rule for the made-up houses across the street, run as plain numbers.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GLSL_MIRROR } from '../src/walk/gfx/mirror.js';

const at = GLSL_MIRROR.indexOf('float barred('), body = at < 0 ? 'return 1;' : GLSL_MIRROR.slice(GLSL_MIRROR.indexOf('{', at) + 1, GLSL_MIRROR.indexOf('}', at)).replace(/\bfloat\b/g, 'let').replace(/(\d)\.(?![\d.])/g, '$1').replace(/(\W)\.(\d)/g, '$10.$2');
const barred = new Function('R', 'V', 'd', `const smoothstep=(a,b,x)=>{ const t=Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t); }, flatDot=(a,b)=>(a[0]*b[0]+a[1]*b[1])/(Math.hypot(a[0],a[1])*Math.hypot(b[0],b[1])); ${body}`);
const way = (deg) => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180), 0.05], N = 0;

test('whoever looks straight at a pane from far away proves that no house stands before it', () => {
  assert.ok(barred(way(N), way(N), 1200) < 0.02, 'a tower across the river, straight on'); assert.ok(barred(way(12), way(-12), 400) < 0.12, 'nearly straight on, down a long street');
  assert.ok(barred(way(N), way(N), 20) > 0.98, 'from the other side of the street the house behind one is mirrored'); assert.ok(barred(way(70), way(-70), 300) > 0.98, 'along an avenue the houses opposite are');
  assert.ok(barred(way(70), way(-70), 1590) < 0.02, 'and where the row ends for good (1600 m) nothing is left of it that could be seen to go');
});
test('both cities ask for it, and a pane smaller than a point hangs true: the torn edge was noise', () => {
  const old = readFileSync(new URL('../src/walk/gfx/city.js', import.meta.url), 'utf8'), near = readFileSync(new URL('../src/walk/city/material.js', import.meta.url), 'utf8');
  assert.match(old, /mirrored\(vW,R,Gn,vTop,night,barred\(R,V,dist\)\)/); assert.match(near, /uMade\*barred\(R,/); assert.match(old, /w\*=1\.-smoothstep\([^)]*max\(fu,fv\)\)/);
});
