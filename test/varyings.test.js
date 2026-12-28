// What one stage of a program hands to the next is declared in both: the mistake that no test of numbers sees and that leaves the ground black.
import test from 'node:test';
import assert from 'node:assert/strict';
import { VERTEX, HEAD, BODY } from '../src/walk/ground/glsl.js';
const names = (t, word) => [...t.matchAll(new RegExp(`\\b${word}\\s+(?:highp\\s+|flat\\s+)?\\w+\\s+([^;(]+);`, 'g'))].flatMap((m) => m[1].split(',').map((v) => v.trim().replace(/\[.*/, '')));
test('the ground reads no varying and no uniform that is not declared', () => { for (const low of [false, true]) { const f = HEAD(low) + BODY(low), v = new Set(names(VERTEX.head, 'varying')), d = new Set(names(f, 'varying')); for (const n of d) assert.ok(v.has(n) || ['vWpos', 'vNormal'].includes(n), `${n} comes from nowhere`); const known = new Set([...names(f, 'uniform'), 'uWet', 'uSnow', 'uRain', 'uTime', 'uSunV', 'uEyeW', 'uUnder', 'uHi', 'uNoi']); for (const m of new Set(f.match(/\bu[A-Z]\w*/g))) assert.ok(known.has(m), `${m} is not declared`); for (const m of new Set(f.match(/\bv[A-Z]\w*/g))) assert.ok(d.has(m) || ['vWpos', 'vNormal', 'vViewPosition'].includes(m), `${m} is not declared`); } });
