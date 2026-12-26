// A merge can lose a declaration, and nothing notices until the page stops at that line. This reads every module of src/ with the parser that Vite brings along and looks for names that nobody declares.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSync as parse } from 'rolldown/experimental';

const root = fileURLToPath(new URL('..', import.meta.url)), files = []; (function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.js$/.test(f)) files.push(p); } })(join(root, 'src'));
const G = new Set(('undefined NaN Infinity globalThis window document navigator location console performance fetch setTimeout clearTimeout setInterval clearInterval requestAnimationFrame cancelAnimationFrame queueMicrotask Math JSON Object Array String Number Boolean Date Map Set WeakMap WeakSet WeakRef Promise Symbol RegExp Error TypeError Proxy Reflect BigInt Intl URL URLSearchParams Blob File FileReader Worker self postMessage Uint8Array Int8Array Uint16Array Int16Array Uint32Array Int32Array Float32Array Float64Array Uint8ClampedArray BigInt64Array BigUint64Array ArrayBuffer SharedArrayBuffer DataView Atomics TextDecoder TextEncoder parseInt parseFloat isNaN isFinite encodeURIComponent decodeURIComponent encodeURI decodeURI atob btoa crypto Image ImageData ImageBitmap createImageBitmap OffscreenCanvas HTMLElement HTMLCanvasElement HTMLImageElement Element Node Event CustomEvent KeyboardEvent MouseEvent PointerEvent TouchEvent EventTarget AbortController AbortSignal Response Request Headers DecompressionStream CompressionStream ReadableStream TransformStream WebSocket localStorage sessionStorage indexedDB caches history screen addEventListener removeEventListener dispatchEvent matchMedia getComputedStyle innerWidth innerHeight devicePixelRatio scrollTo open close alert confirm prompt structuredClone MutationObserver ResizeObserver IntersectionObserver PerformanceObserver AudioContext webkitAudioContext OfflineAudioContext Audio AudioBuffer GainNode WebGL2RenderingContext WebGLRenderingContext Path2D DOMMatrix DOMPoint DOMParser FontFace getSelection speechSynthesis SpeechSynthesisUtterance Notification process arguments eval importScripts WorkerGlobalScope DedicatedWorkerGlobalScope FinalizationRegistry AggregateError isSecureContext registerProcessor AudioWorkletNode AudioWorkletProcessor sampleRate currentTime BroadcastChannel MessageEvent onmessage __DATA__ visualViewport reportError').split(' '));
/** Names used in a module that are neither declared there nor known to every browser: [name, line]. */
function loose(f, src) {
  const ast = parse(f, src).program;
  const miss = new Map(), scope = (up) => ({ up, n: new Set() }), has = (s, n) => { for (; s; s = s.up) if (s.n.has(n)) return true; return false; };
  const pat = (p, s) => { if (!p) return; if (p.type === 'Identifier') s.n.add(p.name); else if (p.type === 'ObjectPattern') for (const q of p.properties) pat(q.type === 'RestElement' ? q.argument : q.value, s); else if (p.type === 'ArrayPattern') for (const q of p.elements) pat(q, s); else if (p.type === 'AssignmentPattern') pat(p.left, s); else if (p.type === 'RestElement') pat(p.argument, s); };
  const isFn = (n) => /Function/.test(n.type), kids = (n, fn) => { for (const k in n) { if (k === 'type' || k === 'start' || k === 'end' || k === 'loc' || k === 'range' || k === 'parent') continue; const v = n[k]; if (Array.isArray(v)) { for (const q of v) if (q && typeof q === 'object' && q.type) fn(q, k); } else if (v && typeof v === 'object' && v.type) fn(v, k); } };
  const hoist = (n, s, top) => { if (n.type === 'VariableDeclaration') { if (n.kind === 'var' || top) for (const d of n.declarations) pat(d.id, s); } else if (n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') { if (n.id) s.n.add(n.id.name); if (!top) return; } else if (n.type === 'ImportDeclaration') for (const q of n.specifiers) s.n.add(q.local.name); else if (/^Export/.test(n.type) && n.declaration) hoist(n.declaration, s, true); if (isFn(n) || /^Class/.test(n.type)) return; if (n.type === 'BlockStatement' || /Statement$|^Switch|^Catch|^Program/.test(n.type)) kids(n, (q) => { if (!isFn(q) && /Statement$|^SwitchCase|^CatchClause|^VariableDeclaration$/.test(q.type)) hoistVar(q, s); }); };
  const hoistVar = (n, s) => { if (n.type === 'VariableDeclaration') { if (n.kind === 'var') for (const d of n.declarations) pat(d.id, s); return; } if (isFn(n)) return; kids(n, (q) => { if (/Statement$|^SwitchCase|^CatchClause|^VariableDeclaration$/.test(q.type)) hoistVar(q, s); }); };
  const body = (list, s) => { for (const n of list) hoist(n, s, true); };
  const expr = (p, s) => { if (!p) return; if (p.type === 'Identifier') return; if (p.type === 'ObjectPattern') for (const q of p.properties) { if (q.type === 'RestElement') continue; if (q.computed) go(q.key, s); expr(q.value, s); } else if (p.type === 'ArrayPattern') for (const q of p.elements) expr(q, s); else if (p.type === 'AssignmentPattern') { go(p.right, s); expr(p.left, s); } else if (p.type === 'RestElement') expr(p.argument, s); };
  function go(n, s) {
    if (!n || typeof n !== 'object') return;
    switch (n.type) {
      case 'Identifier': if (!has(s, n.name) && !G.has(n.name)) miss.set(n.name, (miss.get(n.name) || []).concat(n.start)); return;
      case 'Program': { const t = scope(null); body(n.body, t); for (const q of n.body) go(q, t); return; }
      case 'BlockStatement': case 'StaticBlock': { const t = scope(s); body(n.body, t); for (const q of n.body) go(q, t); return; }
      case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': { const t = scope(s); for (const k of ['init', 'left']) if (n[k]?.type === 'VariableDeclaration') hoist(n[k], t, true); for (const k of ['init', 'left', 'right', 'test', 'update', 'body']) go(n[k], t); return; }
      case 'SwitchStatement': { go(n.discriminant, s); const t = scope(s); for (const c of n.cases) body(c.consequent, t); for (const c of n.cases) { go(c.test, t); for (const q of c.consequent) go(q, t); } return; }
      case 'CatchClause': { const t = scope(s); pat(n.param, t); expr(n.param, t); go(n.body, t); return; }
      case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression': { const t = scope(s); if (n.type === 'FunctionExpression' && n.id) t.n.add(n.id.name); const P = n.params.items || n.params; for (const p of P) pat(p.type === 'FormalParameter' ? p.pattern : p, t); for (const p of P) expr(p.type === 'FormalParameter' ? p.pattern : p, t); if (n.body?.type === 'BlockStatement' || n.body?.type === 'FunctionBody') { const b = n.body.body || n.body.statements; for (const q of b) hoistVar(q, t); body(b, t); for (const q of b) go(q, t); } else go(n.body, t); return; }
      case 'ClassDeclaration': case 'ClassExpression': { const t = scope(s); if (n.id) t.n.add(n.id.name); go(n.superClass, t); for (const m of n.body.body) { if (m.computed) go(m.key, t); go(m.value, t); if (m.type === 'StaticBlock') go(m, t); } return; }
      case 'VariableDeclarator': expr(n.id, s); go(n.init, s); return;
      case 'MemberExpression': case 'StaticMemberExpression': case 'ComputedMemberExpression': go(n.object, s); if (n.computed) go(n.property, s); return;
      case 'Property': if (n.computed) go(n.key, s); go(n.value, s); return;
      case 'LabeledStatement': go(n.body, s); return; case 'BreakStatement': case 'ContinueStatement': case 'ImportDeclaration': case 'MetaProperty': case 'ExportAllDeclaration': return;
      case 'ExportNamedDeclaration': go(n.declaration, s); if (!n.source) for (const q of n.specifiers) go(q.local, s); return;
      case 'AssignmentExpression': if (n.left.type === 'ObjectPattern' || n.left.type === 'ArrayPattern') { (function t(p) { if (!p) return; if (p.type === 'ObjectPattern') for (const q of p.properties) t(q.type === 'RestElement' ? q.argument : q.value); else if (p.type === 'ArrayPattern') p.elements.forEach(t); else if (p.type === 'AssignmentPattern') { t(p.left); go(p.right, s); } else if (p.type === 'RestElement') t(p.argument); else go(p, s); })(n.left); } else go(n.left, s); go(n.right, s); return;
      case 'UnaryExpression': if (n.operator === 'typeof' && n.argument.type === 'Identifier') return; go(n.argument, s); return;
      default: kids(n, (q) => go(q, s));
    }
  }
  go(ast, null); return [...miss].map(([k, v]) => `${k} (line ${src.slice(0, v[0]).split('\n').length})`);
}
test('every name that is used is declared somewhere', () => {
  assert.ok(files.length > 300); const bad = files.flatMap((f) => loose(f, readFileSync(f, 'utf8')).map((m) => `${f.slice(root.length)}: ${m}`)); assert.deepEqual(bad, []);
  assert.deepEqual(loose('a.js', 'const { a, b: [c = 1] } = q; function f(x, ...y) { let z = x; return z + y.length + g(); } export { f }; for (const i of [1]) i; try { a; } catch { c; }'), ['q (line 1)', 'g (line 1)']);
});
test('no name stands twice in one object: the second would silence the first', () => {
  const bad = []; for (const f of files) { const src = readFileSync(f, 'utf8'); (function go(n) { if (n.type === 'ObjectExpression') { const seen = new Set(); for (const q of n.properties) { if (q.type !== 'Property' || q.computed || q.kind !== 'init') continue; const k = q.key.name ?? String(q.key.value); if (seen.has(k)) bad.push(`${f.slice(root.length)}:${src.slice(0, q.start).split('\n').length} ${k}`); seen.add(k); } } for (const k in n) { const v = n[k]; if (Array.isArray(v)) { for (const q of v) if (q?.type) go(q); } else if (v?.type) go(v); } })(parse(f, src).program); } assert.deepEqual(bad, []);
});
